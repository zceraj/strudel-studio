/**
 * Everything the app can play, grouped the way a beginner thinks about it rather than the way
 * Strudel implements it. Sample names come from the libraries loaded in src/controller/strudelEngine.ts.
 */
import { DRUM_KITS } from './drumKits';

export { DRUM_KITS };

/** Steps per bar: sixteenth notes, 4 per beat, like GarageBand's step sequencer. */
export const STEPS_PER_BAR = 16;
export const STEPS_PER_BEAT = 4;

/**
 * Loop lengths a track can have, in bars. Only powers of two, so every track lines up again
 * at least every MAX_BARS bars (a 3-bar loop over a 4-bar loop would drift for 12 bars).
 */
export const BAR_OPTIONS = [1, 2, 4, 8] as const;
export const MAX_BARS = 8;

/** Section lengths, in bars. Powers of two again, so every track's loop fits a section exactly. */
export const SECTION_BAR_OPTIONS = [1, 2, 4, 8, 16, 32] as const;
export const DEFAULT_SECTION_BARS = 8;
/** Names offered for new sections, in order; after these, "Section 8", "Section 9"... */
export const SECTION_NAMES = ['Intro', 'Verse', 'Chorus', 'Build', 'Drop', 'Bridge', 'Outro'];

// ---------------- Drums ----------------

export const DRUM_PIECES: Record<string, string> = {
  bd: 'Kick',
  sd: 'Snare',
  rim: 'Rimshot',
  cp: 'Clap',
  hh: 'Closed hi-hat',
  oh: 'Open hi-hat',
  lt: 'Low tom',
  mt: 'Mid tom',
  ht: 'High tom',
  rd: 'Ride',
  cr: 'Crash',
  sh: 'Shaker',
  cb: 'Cowbell',
  tb: 'Tambourine',
  perc: 'Percussion',
  misc: 'Misc',
};

/** Rows a new drum track starts with (all steps off). */
export const DEFAULT_DRUM_ROWS = ['bd', 'sd', 'hh', 'oh'];
export const DEFAULT_KIT = 'RolandTR808';

/** Listed first in the kit dropdown; the rest follow alphabetically. */
export const FEATURED_KITS = ['RolandTR808', 'RolandTR909', 'LinnDrum', 'AkaiMPC60', 'RolandTR707', ''];

/** "RolandTR808" -> "Roland TR808", "" -> "Default kit". */
export function kitLabel(kit: string): string {
  if (!kit) return 'Default kit';
  return kit.replace(/([a-z])([A-Z])/g, '$1 $2');
}

/** How many samples a kit has for a drum (0 = the kit doesn't have it). */
export const kitCount = (kit: string, piece: string): number => DRUM_KITS[kit]?.[piece] ?? 0;

// ---------------- Pitched instruments ----------------

export type InstrumentCategory = 'keys' | 'mallets' | 'strings' | 'winds' | 'synths';

export interface Instrument {
  id: string;
  label: string;
  /** Strudel sound name passed to .s(). */
  sound: string;
  category: InstrumentCategory;
  /** Lowest octave shown by default (fits the instrument's real range). */
  octave: number;
  /** Built-in Strudel oscillator rather than a sample: gets FM and vibrato controls. */
  synth?: boolean;
  /** Names for sample variants, if the instrument has several tones. */
  tones?: string[];
}

const group = (category: InstrumentCategory, items: Array<Omit<Instrument, 'category'>>): Instrument[] =>
  items.map((i) => ({ ...i, category }));

// Kalimba and Ocarina are left out: their VCSL files sit in folders with a comma in the name,
// and Chrome refuses to download them (ERR_RESPONSE_HEADERS_MULTIPLE_CONTENT_DISPOSITION).
export const INSTRUMENT_GROUPS: Array<{ category: InstrumentCategory; label: string; instruments: Instrument[] }> = [
  {
    category: 'keys',
    label: 'Keys',
    instruments: group('keys', [
      { id: 'piano', label: 'Grand Piano', sound: 'piano', octave: 3 },
      { id: 'fmpiano', label: 'Electric Piano', sound: 'fmpiano', octave: 3 },
      { id: 'organ', label: 'Organ', sound: 'organ_full', octave: 3 },
      { id: 'clavi', label: 'Clavi Synth', sound: 'clavisynth', octave: 3 },
    ]),
  },
  {
    category: 'mallets',
    label: 'Mallets & Bells',
    instruments: group('mallets', [
      { id: 'marimba', label: 'Marimba', sound: 'marimba', octave: 3 },
      { id: 'vibraphone', label: 'Vibraphone', sound: 'vibraphone', octave: 3 },
      { id: 'xylophone', label: 'Xylophone', sound: 'xylophone_medium_ff', octave: 4 },
      { id: 'glockenspiel', label: 'Glockenspiel', sound: 'glockenspiel', octave: 5 },
      { id: 'tubularbells', label: 'Tubular Bells', sound: 'tubularbells', octave: 3 },
    ]),
  },
  {
    category: 'strings',
    label: 'Strings',
    instruments: group('strings', [
      // Dirt-Samples "gtr": one C note in three tones (gtr:0 clean, gtr:1 overdrive, gtr:2 distorted), repitched by note().
      { id: 'guitar', label: 'Guitar', sound: 'gtr', octave: 3, tones: ['Clean', 'Overdrive', 'Distorted'] },
      { id: 'harp', label: 'Harp', sound: 'harp', octave: 3 },
      { id: 'folkharp', label: 'Folk Harp', sound: 'folkharp', octave: 3 },
      { id: 'strumstick', label: 'Strumstick', sound: 'strumstick', octave: 3 },
    ]),
  },
  {
    category: 'winds',
    label: 'Winds',
    instruments: group('winds', [
      { id: 'sax', label: 'Saxophone', sound: 'sax', octave: 3 },
      { id: 'recorder', label: 'Recorder', sound: 'recorder_alto_sus', octave: 4 },
      { id: 'harmonica', label: 'Harmonica', sound: 'harmonica', octave: 3 },
    ]),
  },
  {
    category: 'synths',
    label: 'Synths',
    instruments: group('synths', [
      { id: 'synthbass', label: 'Synth Bass', sound: 'sawtooth', octave: 2, synth: true },
      { id: 'lead', label: 'Square Lead', sound: 'square', octave: 4, synth: true },
      { id: 'softsynth', label: 'Soft Synth', sound: 'triangle', octave: 3, synth: true },
      { id: 'puretone', label: 'Pure Tone', sound: 'sine', octave: 4, synth: true },
    ]),
  },
];

export const INSTRUMENTS: Record<string, Instrument> = Object.fromEntries(
  INSTRUMENT_GROUPS.flatMap((g) => g.instruments).map((i) => [i.id, i]),
);

/** Instruments that open in the Chords view; the rest open in Notes. */
export const CHORD_FIRST = ['piano', 'fmpiano', 'organ', 'clavi', 'guitar', 'harp', 'folkharp', 'strumstick'];

/** The sound name used in code, including the tone variant ("gtr:2"). */
export function instrumentSound(instrument: string, tone: number): string {
  const inst = INSTRUMENTS[instrument];
  return inst.tones && tone > 0 ? `${inst.sound}:${tone}` : inst.sound;
}

// ---------------- Notes and scales ----------------

export const SCALES: Record<string, { label: string; intervals: number[] }> = {
  major: { label: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
  majpent: { label: 'Major pentatonic', intervals: [0, 2, 4, 7, 9] },
  minpent: { label: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10] },
  blues: { label: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
  chromatic: { label: 'All notes', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
};

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** MIDI 60 -> "C4" (Strudel uses C4 = 60). */
export const midiToName = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
export const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
export const inScale = (midi: number, root: number, scale: string) =>
  SCALES[scale].intervals.includes((((midi - root) % 12) + 12) % 12);

/** Piano-roll rows: every note of the scale across two octaves, highest first. */
export function scaleRows(root: number, scale: string, octave: number): number[] {
  const base = (octave + 1) * 12 + root;
  const rows: number[] = [];
  for (let o = 0; o < 2; o++) for (const i of SCALES[scale].intervals) rows.push(base + o * 12 + i);
  rows.push(base + 24);
  return rows.reverse();
}

/** Note lengths offered in the Notes view, in sixteenths. */
export const NOTE_LENGTHS: Array<[number, string]> = [
  [1, '1/16'],
  [2, '1/8'],
  [4, 'Beat'],
  [8, 'Half bar'],
  [16, 'Whole bar'],
];

/** Musical typing, GarageBand-style: home row = white keys, row above = black keys. Values are semitones up. */
export const TYPING_KEYS: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  o: 13,
  l: 14,
  p: 15,
  ';': 16,
};

// ---------------- Chords ----------------

/** The chord timeline is in eighth notes; its length is the track's bars. */
export const EIGHTHS_PER_BAR = 8;

export type ChordFamily = 'major' | 'minor';

/**
 * The chords that fit a key (diatonic triads; the diminished chord is left out for beginners).
 * iv = semitones above the key, q = triad symbol, q7 = seventh-chord symbol
 * (Strudel symbols: '' major, m minor, 7 dominant 7th, m7 minor 7th, ^7 major 7th).
 * Presets are [degree, length in eighths]; a bar is 8 eighths.
 */
const wholeBars = (degrees: number[]): Array<[number, number]> => degrees.map((d) => [d, EIGHTHS_PER_BAR]);
const halfBars = (degrees: number[]): Array<[number, number]> => degrees.map((d) => [d, EIGHTHS_PER_BAR / 2]);
export const CHORD_SETS: Record<
  ChordFamily,
  { iv: number[]; q: string[]; q7: string[]; roman: string[]; presets: Array<[string, Array<[number, number]>]> }
> = {
  major: {
    iv: [0, 2, 4, 5, 7, 9],
    q: ['', 'm', 'm', '', '', 'm'],
    q7: ['^7', 'm7', 'm7', '^7', '7', 'm7'],
    roman: ['I', 'ii', 'iii', 'IV', 'V', 'vi'],
    presets: [
      ['Pop', wholeBars([0, 4, 5, 3])],
      ['Fifties', wholeBars([0, 5, 3, 4])],
      ['Sad', wholeBars([5, 3, 0, 4])],
      ['Two per bar', halfBars([0, 4, 5, 3, 0, 4, 5, 3])],
      [
        'Turnaround',
        [
          [0, 8],
          [5, 8],
          [1, 4],
          [4, 4],
          [0, 8],
        ],
      ],
    ],
  },
  minor: {
    iv: [0, 3, 5, 7, 8, 10],
    q: ['m', '', 'm', 'm', '', ''],
    q7: ['m7', '^7', 'm7', 'm7', '^7', '7'],
    roman: ['i', 'III', 'iv', 'v', 'VI', 'VII'],
    presets: [
      ['Epic', wholeBars([0, 4, 1, 5])],
      ['Classic', wholeBars([0, 2, 3, 0])],
      ['Drift', wholeBars([0, 5, 4, 5])],
      ['Two per bar', halfBars([0, 4, 1, 5, 0, 4, 2, 3])],
      [
        'Build',
        [
          [0, 8],
          [4, 8],
          [5, 4],
          [3, 4],
          [0, 8],
        ],
      ],
    ],
  },
};

export const chordFamily = (scale: string): ChordFamily =>
  ['minor', 'minpent', 'blues'].includes(scale) ? 'minor' : 'major';

/** How chords are played. pat = a struct() rhythm, or the n() pattern for arpeggios. */
export const CHORD_STYLES: Record<string, { label: string; pat?: string; arp?: boolean }> = {
  hold: { label: 'Hold' },
  beats: { label: 'On every beat', pat: 'x x x x' },
  pop: { label: 'Pop rhythm', pat: 'x ~ x x ~ x x ~' },
  // Key kept as 'offbeat' so saved projects keep their sound; beats 2 and 4 are a backbeat.
  offbeat: { label: 'Backbeat (2 & 4)', pat: '~ x ~ x' },
  upbeat: { label: 'Off-beats', pat: '~ x ~ x ~ x ~ x' },
  arp: { label: 'Arpeggio up', pat: '0 1 2 3 4 5', arp: true },
  arpud: { label: 'Arpeggio up & down', pat: '0 1 2 3 4 3 2 1', arp: true },
};

/**
 * Where a chord style plays within one bar, in sixteenth steps (for previews and the track overview).
 * n = which note of the chord an arpeggio plays (null = the whole chord).
 */
export function styleHits(style: string): Array<{ step: number; len: number; n: number | null }> {
  const st = CHORD_STYLES[style];
  if (!st.pat) return [{ step: 0, len: STEPS_PER_BAR, n: null }];
  const parts = st.pat.split(' ');
  const per = STEPS_PER_BAR / parts.length;
  return parts
    .map((p, i) => ({ step: i * per, len: per, n: st.arp ? Number(p) : null, on: st.arp || p === 'x' }))
    .filter((h) => h.on)
    .map(({ step, len, n }) => ({ step, len, n }));
}

/** Chord range = the voicing anchor (c4 / c5 / c6). Middle (5) is Strudel's default, so it isn't written out. */
export const CHORD_RANGES: Array<[number, string]> = [
  [4, 'Low'],
  [5, 'Middle'],
  [6, 'High'],
];

/** Lengths offered for new chords, in eighths. */
export const CHORD_LENGTHS: Array<[number, string]> = [
  [1, '1/8'],
  [2, '1/4'],
  [4, 'Half bar'],
  [8, 'Whole bar'],
];
