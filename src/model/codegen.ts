import {
  CHORD_SETS,
  CHORD_STYLES,
  EIGHTHS_PER_BAR,
  INSTRUMENTS,
  NOTE_NAMES,
  STEPS_PER_BAR,
  STEPS_PER_BEAT,
  chordFamily,
  instrumentSound,
  kitCount,
  midiToName,
} from './catalog';
import { isSong, sectionById } from './song';
import type { DrumTrack, InstrumentTrack, Note, Project, Section, Track } from './types';

/**
 * Turn one token per step into mini-notation grouped by beat, so the code mirrors the grid:
 * ["bd","~","~","~", "~","~","~","~", ...] -> "[bd ~ ~ ~] ~ ..."
 */
export function stepsToMini(tokens: string[]): string {
  const beats: string[] = [];
  for (let i = 0; i < tokens.length; i += STEPS_PER_BEAT) {
    const beat = tokens.slice(i, i + STEPS_PER_BEAT);
    beats.push(beat.every((t) => t === '~') ? '~' : `[${beat.join(' ')}]`);
  }
  return beats.join(' ');
}

/** True if the mini-notation is one bracketed group, like "[C G]" (but not "[a] [b]"). */
function isOneGroup(mini: string): boolean {
  if (!mini.startsWith('[')) return false;
  let depth = 0;
  for (let i = 0; i < mini.length; i++) {
    if (mini[i] === '[') depth++;
    else if (mini[i] === ']' && --depth === 0) return i === mini.length - 1;
  }
  return false;
}

/** One bar as a single item for < >: a rest, a single word, or the bar wrapped in [ ]. */
function barItem(mini: string): string {
  if (mini.split(/\s+/).every((w) => w === '~')) return '~';
  return !/[\s,]/.test(mini) || isOneGroup(mini) ? mini : `[${mini}]`;
}

/**
 * A loop of several bars as mini-notation, given each bar's own mini-notation.
 * Inside "< >" Strudel plays one item per cycle (one bar), so "<C G Am F>" is four bars.
 * - If the bars repeat (A A A A, or A B A B), only the repeating part is written: "A" or "<A B>".
 *   A loop that is the same every bar comes out exactly like a 1-bar loop.
 * - Runs of the same bar are written once with "!": "<[...]!3 [fill]>" = that bar 3 times, then the fill.
 *   Single words (chord names, rests) are written out instead: "<C ~ ~ ~>" reads better than "<C ~!3>".
 */
export function loopToMini(bars: string[]): string {
  let period = bars.length;
  for (let p = 1; p < bars.length; p *= 2) {
    if (bars.length % p === 0 && bars.every((b, i) => b === bars[i % p])) {
      period = p;
      break;
    }
  }
  if (period === 1) return bars[0];
  const items = bars.slice(0, period).map(barItem);
  const out: string[] = [];
  for (let i = 0; i < items.length;) {
    let run = 1;
    while (items[i + run] === items[i]) run++;
    if (run > 1 && items[i].startsWith('[')) out.push(`${items[i]}!${run}`);
    else for (let k = 0; k < run; k++) out.push(items[i]);
    i += run;
  }
  return `<${out.join(' ')}>`;
}

/**
 * Split notes at bar lines and give each bar its notes, with steps counted from the start of that bar.
 * A note held across a bar line is played again at the start of the next bar (like chords).
 */
function notesByBar(notes: Note[], bars: number): Note[][] {
  const out: Note[][] = Array.from({ length: bars }, () => []);
  for (const n of notes) {
    let s = n.step;
    const end = Math.min(n.step + n.len, bars * STEPS_PER_BAR);
    while (s < end) {
      const b = Math.floor(s / STEPS_PER_BAR);
      const barEnd = Math.min(end, (b + 1) * STEPS_PER_BAR);
      out[b].push({ midi: n.midi, step: s - b * STEPS_PER_BAR, len: barEnd - s });
      s = barEnd;
    }
  }
  return out;
}

/**
 * Piano-roll notes as mini-notation, one bar per cycle (see loopToMini).
 * Within a bar: only short notes are grouped by beat, chords as "[c4,e4,g4]".
 * Any held note: one lane per voice, "_" holds the note ("c4 _ _" = 3 steps), lanes joined with ",".
 */
export function notesToMini(notes: Note[], bars = 1): string {
  return loopToMini(notesByBar(notes, bars).map(barNotesToMini));
}

/** One bar of notes (steps 0–15) as mini-notation. */
function barNotesToMini(notes: Note[]): string {
  const name = (m: number) => midiToName(m).toLowerCase();
  if (notes.every((n) => n.len === 1)) {
    return stepsToMini(
      Array.from({ length: STEPS_PER_BAR }, (_, step) => {
        const names = notes
          .filter((n) => n.step === step)
          .sort((a, b) => a.midi - b.midi)
          .map((n) => name(n.midi));
        if (names.length === 0) return '~';
        return names.length === 1 ? names[0] : `[${names.join(',')}]`;
      }),
    );
  }
  const lanes: Array<{ end: number; tokens: string[] }> = [];
  for (const n of [...notes].sort((a, b) => a.step - b.step || a.midi - b.midi)) {
    let lane = lanes.find((l) => l.end <= n.step);
    if (!lane) {
      lane = { end: 0, tokens: Array<string>(STEPS_PER_BAR).fill('~') };
      lanes.push(lane);
    }
    lane.tokens[n.step] = name(n.midi);
    for (let k = 1; k < n.len; k++) lane.tokens[n.step + k] = '_';
    lane.end = n.step + n.len;
  }
  return lanes.map((l) => l.tokens.join(' ')).join(', ');
}

/** "C", "Am", "G7", "F^7"... for a chord degree in the track's key. */
export function chordName(t: Pick<InstrumentTrack, 'root' | 'scale' | 'sevenths'>, degree: number): string {
  const set = CHORD_SETS[chordFamily(t.scale)];
  return NOTE_NAMES[(t.root + set.iv[degree]) % 12] + (t.sevenths ? set.q7 : set.q)[degree];
}

/**
 * The chord timeline, one bar per cycle (see loopToMini): "<C G Am F>" for four bars.
 * Each bar uses the coarsest grid that fits: "C" (whole bar), "[C G]" (halves), "[C G Am F]" (beats)
 * or 8 eighths, with "_" to hold. Chords that cross a bar line are split there. Returns null if empty.
 */
export function chordProgression(t: InstrumentTrack): string | null {
  const bars: string[] = [];
  for (let b = 0; b < t.bars; b++) {
    const lo = b * EIGHTHS_PER_BAR;
    const segs = t.chords
      .map((c) => ({
        degree: c.degree,
        s: Math.max(c.start, lo) - lo,
        e: Math.min(c.start + c.len, lo + EIGHTHS_PER_BAR) - lo,
      }))
      .filter((x) => x.e > x.s)
      .sort((x, y) => x.s - y.s);
    if (segs.length === 0) {
      bars.push('~');
      continue;
    }
    const cuts = segs.flatMap((x) => [x.s, x.e]);
    const slots = [1, 2, 4, 8].find((k) => cuts.every((c) => c % (EIGHTHS_PER_BAR / k) === 0)) ?? 8;
    const unit = EIGHTHS_PER_BAR / slots;
    const tokens = Array<string>(slots).fill('~');
    for (const x of segs) {
      tokens[x.s / unit] = chordName(t, x.degree);
      for (let u = x.s / unit + 1; u < x.e / unit; u++) tokens[u] = '_';
    }
    bars.push(slots === 1 ? tokens[0] : `[${tokens.join(' ')}]`);
  }
  return bars.every((x) => x === '~') ? null : loopToMini(bars);
}

const withGain = (code: string, volume: number) => (volume === 1 ? code : `${code}.gain(${volume})`);

function drumCode(t: DrumTrack): string | null {
  const rows = t.rows
    // Skip empty rows and drums this kit doesn't have (they'd be "sound not found" in Strudel).
    .filter((r) => r.steps.some(Boolean) && kitCount(t.kit, r.piece) > 0)
    .map((r) => {
      const word = r.variant ? `${r.piece}:${r.variant}` : r.piece;
      const tokens = r.steps.map((on) => (on ? word : '~'));
      // Each row loops on its own: "<[bar 1]!3 [bar 4]>" when the bars differ, just the bar when they don't.
      return loopToMini(
        Array.from({ length: t.bars }, (_, b) => stepsToMini(tokens.slice(b * STEPS_PER_BAR, (b + 1) * STEPS_PER_BAR))),
      );
    });
  if (rows.length === 0) return null;
  // Comma = "play these rows at the same time" in mini-notation.
  let code = `s("${rows.join(', ')}")`;
  if (t.kit) code += `.bank("${t.kit}")`;
  return withGain(code, t.volume);
}

function instrumentCode(t: InstrumentTrack): string | null {
  const inst = INSTRUMENTS[t.instrument];
  let code: string;
  if (t.mode === 'chords') {
    const prog = chordProgression(t);
    if (!prog) return null;
    const style = CHORD_STYLES[t.style];
    const anchor = t.range !== 5 ? `.anchor("c${t.range}")` : '';
    // voicing() turns chord names into notes; struct() sets the rhythm; n() picks notes for arpeggios.
    code = style.arp
      ? `n("${style.pat}").chord("${prog}")${anchor}.voicing()`
      : `chord("${prog}")${style.pat ? `.struct("${style.pat}")` : ''}${anchor}.voicing()`;
  } else {
    if (t.notes.length === 0) return null;
    code = `note("${notesToMini(t.notes, t.bars)}")`;
  }
  code += `.s("${instrumentSound(t.instrument, t.tone)}")`;
  if (inst.synth) {
    if (t.fm > 0) code += `.fm(${t.fm})`;
    if (t.vibrato > 0) code += `.vib(${t.vibrato}).vibmod(0.3)`;
  }
  return withGain(code, t.volume);
}

/** Strudel code for one track, or null if the track has nothing to play yet. */
export function trackToCode(t: Track): string | null {
  return t.type === 'drums' ? drumCode(t) : instrumentCode(t);
}

export interface CodeLine {
  text: string;
  /** The track this line came from, for highlighting the selected track. */
  trackId?: string;
}

export interface ProgramOptions {
  /** Play just this section on repeat (by id) instead of the whole song. */
  section?: string;
}

/** Words a generated name must not take: JavaScript keywords and the Strudel functions the code uses. */
const RESERVED = new Set(
  (
    'break case catch class const continue debugger default delete do else export extends false finally for ' +
    'function if import in instanceof let new null return super switch this throw true try typeof var void ' +
    'while with yield await enum static implements interface package private protected public arguments eval ' +
    'undefined NaN Infinity s n note chord stack arrange silence setcpm sound mask sine cosine saw square ' +
    'tri perlin rand irand cat seq samples hush pure register run choose'
  ).split(' '),
);

/** A readable, unique JavaScript name for a track or section: "Grand Piano" -> grandPiano. */
export function toIdentifier(name: string, fallback: string, used: Set<string>): string {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean);
  let id = words.map((w, i) => (i === 0 ? w[0].toLowerCase() : w[0].toUpperCase()) + w.slice(1)).join('');
  if (!id) id = fallback;
  else if (/^\d/.test(id)) id = fallback + id;
  let unique = id;
  for (let k = 2; RESERVED.has(unique) || used.has(unique); k++) unique = `${id}${k}`;
  used.add(unique);
  return unique;
}

/** "<1 1 1 1 0 0 0 0>" for the bars a track plays in, or null when it plays in all of them. */
export function barMask(bars: boolean[]): string | null {
  const mini = loopToMini(bars.map((on) => (on ? '1' : '0')));
  return mini === '1' ? null : mini;
}

/**
 * The whole program as lines. Muted tracks are left out; if any track is soloed, only soloed tracks play.
 *
 * Without sections, the tracks are layered with stack(...), each preceded by a comment with its name.
 * With sections (a song), each track becomes a named const, each section a stack of the tracks that play
 * in it (.mask() silences the bars a track sits out), and arrange(...) plays the sections in order.
 */
export function programLines(project: Project, options: ProgramOptions = {}): CodeLine[] {
  const anySolo = project.tracks.some((t) => t.solo);
  const parts = project.tracks
    .filter((t) => !t.muted && (!anySolo || t.solo))
    .map((t) => ({ t, code: trackToCode(t) }))
    .filter((p): p is { t: Track; code: string } => p.code !== null);

  const head: CodeLine = { text: `setcpm(${project.bpm}/4) // ${project.bpm} BPM, 4 beats per cycle` };
  return [head, ...(isSong(project) ? songLines(project, parts, options) : layerLines(parts))];
}

/** Tracks playing together: silence, one track, or a stack(...) with a comment per track. */
function layerLines(parts: Array<{ t: Track; code: string }>): CodeLine[] {
  if (parts.length === 0) return [{ text: 'silence' }];
  if (parts.length === 1) {
    const [{ t, code }] = parts;
    return [
      { text: `// ${t.name}`, trackId: t.id },
      { text: code, trackId: t.id },
    ];
  }
  return [
    { text: 'stack(' },
    ...parts.flatMap(({ t, code }, i) => [
      { text: `  // ${t.name}`, trackId: t.id },
      { text: `  ${code}${i < parts.length - 1 ? ',' : ''}`, trackId: t.id },
    ]),
    { text: ')' },
  ];
}

function songLines(project: Project, parts: Array<{ t: Track; code: string }>, options: ProgramOptions): CodeLine[] {
  const only = sectionById(project, options.section);
  // Sections in the order they first play (or just the one on repeat).
  const order = only ? [only] : [...new Set(project.arrangement)].flatMap((id) => sectionById(project, id) ?? []);
  const playing = (s: Section) => parts.filter(({ t }) => s.parts[t.id]?.some(Boolean));

  // Only one section, and no track sits out any bar: arrange() would play exactly what a plain stack of
  // its tracks plays, so write that instead. A new project stays simple code until the song needs more.
  if (order.length === 1 && playing(order[0]).every(({ t }) => !barMask(order[0].parts[t.id]))) {
    const comment =
      only && project.arrangement.length > 1 ? [{ text: `// Playing only "${only.name}", on repeat` }] : [];
    return [...comment, ...layerLines(playing(order[0]))];
  }
  const used = parts.filter(({ t }) => order.some((s) => playing(s).some((x) => x.t === t)));

  const names = new Set<string>();
  const trackName = new Map(used.map(({ t }) => [t.id, toIdentifier(t.name, 'track', names)]));
  const sectionName = new Map(order.map((s) => [s.id, toIdentifier(s.name, 'section', names)]));

  const lines: CodeLine[] = [];
  if (used.length) lines.push({ text: '' }, { text: '// Tracks' });
  for (const { t, code } of used) lines.push({ text: `const ${trackName.get(t.id)} = ${code}`, trackId: t.id });

  lines.push({ text: '' }, { text: '// Sections: the tracks that play in each part of the song' });
  for (const s of order) {
    const layers = playing(s).map(({ t }) => {
      const mask = barMask(s.parts[t.id]);
      return `${trackName.get(t.id)}${mask ? `.mask("${mask}")` : ''}`;
    });
    const head = `const ${sectionName.get(s.id)} =`;
    if (layers.length === 0) lines.push({ text: `${head} silence` });
    else if (layers.length === 1) lines.push({ text: `${head} ${layers[0]}` });
    else lines.push({ text: `${head} stack(` }, ...layers.map((l) => ({ text: `  ${l},` })), { text: ')' });
  }

  lines.push({ text: '' });
  if (only) {
    lines.push({ text: `// Playing only "${only.name}", on repeat` }, { text: sectionName.get(only.id)! });
    return lines;
  }
  lines.push({ text: '// The song: each section and how many bars it lasts' }, { text: 'arrange(' });
  for (const id of project.arrangement) {
    const s = sectionById(project, id);
    if (s) lines.push({ text: `  [${s.bars}, ${sectionName.get(s.id)}],` });
  }
  lines.push({ text: ')' });
  return lines;
}

/** Generate the complete Strudel program for a project. */
export function generateCode(project: Project, options: ProgramOptions = {}): string {
  return programLines(project, options)
    .map((l) => l.text)
    .join('\n');
}
