import { prepareSeekPattern, type SeekPattern, type SeekSpan } from './seekPattern';

/**
 * Thin wrapper around @strudel/web so the rest of the app (and tests) never touch the audio engine
 * directly. The library is loaded lazily on first use, because browsers only allow audio after a
 * user gesture.
 *
 * Sound libraries (the same ones strudel.cc loads):
 * - Dirt-Samples: the default drum kit and the guitar ("gtr")
 * - tidal-drum-machines: every drum machine for .bank("RolandTR808") etc.
 * - piano.json and VCSL: pitched instruments (piano, marimba, harp, sax, organ_full, ...)
 */

/** One sound to play right now (previews when clicking a key, a chord or a drum cell). */
export interface PreviewSound {
  s: string;
  n?: number;
  note?: number;
  gain?: number;
  /** Seconds. */
  duration: number;
}

type StrudelRepl = {
  scheduler?: { now: () => number; cps?: number; latency?: number; clock?: { duration: number } };
  start: () => Promise<void>;
};
type StrudelModule = {
  initStrudel: (options?: unknown) => Promise<StrudelRepl>;
  evaluate: (code: string, autostart?: boolean) => Promise<unknown>;
  resetGlobalEffects: () => void;
  TimeSpan: new (begin: number, end: number) => SeekSpan;
  hush: () => void;
  superdough: (value: Record<string, unknown>, t: number, duration: number) => Promise<unknown>;
  getAudioContext: () => AudioContext;
  setAudioContext: (ctx: AudioContext) => AudioContext;
};

const DOUGH = 'https://raw.githubusercontent.com/felixroos/dough-samples/main';

let strudel: Promise<StrudelModule> | null = null;
let repl: StrudelRepl | null = null;
let playing = false;
let cycleOffset = 0;
let ctx: AudioContext | null = null;
let loaded: StrudelModule | null = null;
let revision = 0;
let previewRevision = 0;
let evaluation: Promise<void> = Promise.resolve();
let evaluationError: unknown = null;

/**
 * Phones (iOS Safari especially) only allow audio from a context that is created or resumed
 * synchronously inside the tap handler. Strudel creates its own context much later (after loading
 * the library and samples), which phones leave "suspended", so nothing is heard. So we create the
 * context here, call this at the very start of play() and preview() before any `await`, and hand
 * the same context to Strudel in load().
 */
function unlockAudio(): void {
  if (!ctx) {
    ctx = new AudioContext();
    // iOS: play through the silent switch, like a music app, instead of as a "ringer" sound.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
  }
  // Every time: phones also suspend audio after a call, locking the screen or switching apps.
  void ctx.resume().catch(() => {});
  if (ctx.state !== 'running') {
    // Older iOS needs a sound started in the gesture too; a one-sample silent buffer is enough.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    src.connect(ctx.destination);
    src.start();
  }
}

function load(): Promise<StrudelModule> {
  strudel ??= (async () => {
    const s = (await import('@strudel/web')) as unknown as StrudelModule;
    if (ctx) s.setAudioContext(ctx);
    repl = await s.initStrudel({
      editPattern: (pattern: SeekPattern) =>
        prepareSeekPattern(pattern, cycleOffset, (begin, end) => new s.TimeSpan(begin, end)),
      onEvalError: (error: unknown) => {
        evaluationError = error;
      },
      prebake: async () => {
        const samples = (window as unknown as { samples: (url: string) => Promise<void> }).samples;
        // Dirt first: "sax" exists in both Dirt and VCSL, and the later (pitched VCSL) one should win.
        await samples('github:tidalcycles/dirt-samples');
        await Promise.all([
          samples(`${DOUGH}/tidal-drum-machines.json`),
          samples(`${DOUGH}/piano.json`),
          samples(`${DOUGH}/vcsl.json`),
        ]);
      },
    });
    loaded = s;
    return s;
  })().catch((error: unknown) => {
    strudel = null;
    loaded = null;
    repl = null;
    throw error;
  });
  return strudel;
}

/** Start (or update) playback with a full Strudel program. */
export async function play(code: string, startCycle?: number): Promise<void> {
  if (startCycle != null && (!Number.isFinite(startCycle) || startCycle < 0))
    throw new Error('Invalid playback position');
  unlockAudio();
  const token = ++revision;
  if (startCycle != null) {
    playing = false;
    ++previewRevision;
    loaded?.hush();
    loaded?.resetGlobalEffects();
  }
  const s = await load();
  if (token !== revision) return;
  const task = evaluation
    .catch(() => {})
    .then(async () => {
      if (token !== revision) return;
      if (startCycle != null) {
        s.hush();
        s.resetGlobalEffects();
        cycleOffset = startCycle;
      }
      evaluationError = null;
      // Never let an evaluation that became stale auto-start its own clock.
      await s.evaluate(code, false);
      if (evaluationError) throw evaluationError;
      if (token !== revision) {
        s.hush();
        s.resetGlobalEffects();
        playing = false;
        return;
      }
      if (!playing) await repl!.start();
      if (token !== revision) {
        s.hush();
        s.resetGlobalEffects();
        playing = false;
        return;
      }
      playing = true;
    });
  evaluation = task;
  await task;
}

export function stop(): void {
  ++revision;
  ++previewRevision;
  playing = false;
  cycleOffset = 0;
  loaded?.hush();
  loaded?.resetGlobalEffects();
}

/** Current playback position in cycles (1 cycle = 1 bar), or null when stopped or not loaded yet. */
export function getCycle(): number | null {
  if (!playing || !repl?.scheduler) return null;
  const scheduler = repl.scheduler;
  // Cyclist.now() is ahead of audible output by latency minus its query duration.
  // Read the installed scheduler's timing, rather than estimating time with a separate UI clock.
  const ahead = Math.max(0, (scheduler.latency ?? 0) - (scheduler.clock?.duration ?? 0)) * (scheduler.cps ?? 0);
  return cycleOffset + Math.max(0, scheduler.now() - ahead);
}

/** Play a few sounds immediately, outside the pattern. */
export async function preview(sounds: PreviewSound[]): Promise<void> {
  unlockAudio();
  const token = previewRevision;
  const s = await load();
  if (token !== previewRevision) return;
  const t = s.getAudioContext().currentTime + 0.02;
  await Promise.all(sounds.map(({ duration, ...value }) => s.superdough(value, t, duration)));
}
