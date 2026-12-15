import { CHORD_FIRST, DEFAULT_DRUM_ROWS, DEFAULT_KIT, EIGHTHS_PER_BAR, INSTRUMENTS, STEPS_PER_BAR } from './catalog';
import { startSong } from './song';
import { newId } from './ids';
import type { DrumTrack, InstrumentTrack, Project, Track } from './types';

export const createId = (): string => newId('track');

export const emptySteps = (bars: number) => Array<boolean>(bars * STEPS_PER_BAR).fill(false);
const base = { muted: false, solo: false, volume: 1 };

/** A new drum kit track: one bar, the default rows, every step off. */
export function createDrumTrack(partial: Partial<DrumTrack> = {}): DrumTrack {
  const bars = partial.bars ?? 1;
  return {
    ...base,
    id: createId(),
    type: 'drums',
    name: 'Drums',
    kit: DEFAULT_KIT,
    bars,
    rows: DEFAULT_DRUM_ROWS.map((piece) => ({ piece, variant: 0, steps: emptySteps(bars) })),
    ...partial,
  };
}

/**
 * A new instrument track with no notes and no chords. Piano, guitar etc. open in the Chords view
 * with a 4-bar loop (room for a progression); the rest open in Notes with a 1-bar loop.
 */
export function createInstrumentTrack(instrument = 'piano', partial: Partial<InstrumentTrack> = {}): InstrumentTrack {
  const inst = INSTRUMENTS[instrument];
  if (!inst) throw new Error('Unknown instrument: ' + instrument);
  const mode = partial.mode ?? (CHORD_FIRST.includes(instrument) ? 'chords' : 'notes');
  return {
    ...base,
    id: createId(),
    type: 'instrument',
    name: inst.label,
    instrument,
    mode,
    bars: mode === 'chords' ? 4 : 1,
    root: 0,
    scale: 'major',
    octave: inst.octave,
    tone: 0,
    fm: 0,
    vibrato: 0,
    notes: [],
    chords: [],
    sevenths: false,
    style: 'beats',
    range: 5,
    ...partial,
  };
}

/** "drums" or "instrument:<id>", as used by the sidebar tiles and drag-and-drop. */
export function createTrackFromSpec(spec: string): Track {
  if (spec === 'drums') return createDrumTrack();
  if (!/^instrument:[a-z]+$/.test(spec)) throw new Error('Unknown track type');
  const [, id] = spec.split(':');
  return createInstrumentTrack(id);
}

/** A brand-new project: no tracks, and a song with one empty section ("Intro") that new tracks join. */
export function createProject(): Project {
  return startSong({ name: 'Song', bpm: 110, tracks: [], sections: [], arrangement: [] });
}

// ---------------- Loop length ----------------

/**
 * The changes that give a track a new loop length.
 * Longer: the existing loop is repeated to fill the new bars, so it sounds the same until you edit it.
 * Shorter: everything after the new end is cut, and anything that ran past it is shortened.
 * Every loop length is a power of two, so a longer loop is always a whole number of copies.
 */
export function resizeTrack(t: Track, bars: number): Partial<DrumTrack> | Partial<InstrumentTrack> {
  if (bars === t.bars) return {};
  const copies = Math.max(1, Math.floor(bars / t.bars));

  if (t.type === 'drums') {
    const len = bars * STEPS_PER_BAR;
    return {
      bars,
      rows: t.rows.map((r) => ({
        ...r,
        steps: Array.from({ length: len }, (_, i) => r.steps[i % r.steps.length] ?? false),
      })),
    };
  }

  const fit = <T extends { start: number; len: number }>(items: T[], unitsPerBar: number): T[] => {
    const oldEnd = t.bars * unitsPerBar;
    const end = bars * unitsPerBar;
    if (bars > t.bars)
      return Array.from({ length: copies }, (_, k) => items.map((x) => ({ ...x, start: x.start + k * oldEnd }))).flat();
    return items.filter((x) => x.start < end).map((x) => ({ ...x, len: Math.min(x.len, end - x.start) }));
  };
  const notes = fit(
    t.notes.map((n) => ({ ...n, start: n.step })),
    STEPS_PER_BAR,
  ).map(({ start, ...n }) => ({ ...n, step: start }));
  return { bars, notes, chords: fit(t.chords, EIGHTHS_PER_BAR) };
}

/** True if shortening the track to `bars` would delete or shorten something (so the UI can ask first). */
export function resizeLosesContent(t: Track, bars: number): boolean {
  if (bars >= t.bars) return false;
  if (t.type === 'drums') return t.rows.some((r) => r.steps.slice(bars * STEPS_PER_BAR).some(Boolean));
  const noteEnd = bars * STEPS_PER_BAR;
  const chordEnd = bars * EIGHTHS_PER_BAR;
  return t.notes.some((n) => n.step + n.len > noteEnd) || t.chords.some((c) => c.start + c.len > chordEnd);
}
