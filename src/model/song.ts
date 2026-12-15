/**
 * Song structure: sections (which tracks play, and in which bars) and the arrangement (the order
 * sections play in). Pure functions: each takes a Project and returns a new one.
 *
 * With no arrangement the project is a plain loop: every track plays together, as before.
 */
import { DEFAULT_SECTION_BARS, MAX_BARS, SECTION_NAMES, STEPS_PER_BAR } from './catalog';
import type { Project, Section } from './types';
import { newId } from './ids';

const createSectionId = () => newId('section');

export const isSong = (p: Project): boolean => p.arrangement.length > 0;
export const sectionById = (p: Project, id: string | undefined): Section | undefined =>
  p.sections.find((s) => s.id === id);

/** The first unused name from SECTION_NAMES, then "Section 8", "Section 9"... */
function nextName(p: Project): string {
  const used = new Set(p.sections.map((s) => s.name));
  const named = SECTION_NAMES.find((n) => !used.has(n));
  if (named) return named;
  for (let k = SECTION_NAMES.length + 1; ; k++) if (!used.has(`Section ${k}`)) return `Section ${k}`;
}

const everyBar = (bars: number) => Array<boolean>(bars).fill(true);
const copyParts = (parts: Section['parts']) =>
  Object.fromEntries(Object.entries(parts).map(([id, bars]) => [id, [...bars]]));
const insert = <T>(list: T[], at: number, item: T) => [...list.slice(0, at), item, ...list.slice(at)];
const withSection = (p: Project, id: string, change: (s: Section) => Section): Project => ({
  ...p,
  sections: p.sections.map((s) => (s.id === id ? change(s) : s)),
});

/** Turn the loop into a song: one section where every track plays in every bar. */
export function startSong(p: Project): Project {
  const s: Section = {
    id: createSectionId(),
    name: nextName(p),
    bars: DEFAULT_SECTION_BARS,
    parts: Object.fromEntries(p.tracks.map((t) => [t.id, everyBar(DEFAULT_SECTION_BARS)])),
  };
  return { ...p, sections: [s], arrangement: [s.id] };
}

/**
 * Add a new section at position `at` in the song: empty, or starting as a copy of another
 * section (same length, tracks and bars). The copy is independent: changing it leaves the original alone.
 */
export function addSection(p: Project, at: number, copyOf?: string): Project {
  const src = sectionById(p, copyOf);
  const s: Section = {
    id: createSectionId(),
    name: nextName(p),
    bars: src?.bars ?? DEFAULT_SECTION_BARS,
    parts: src ? copyParts(src.parts) : {},
  };
  return { ...p, sections: [...p.sections, s], arrangement: insert(p.arrangement, at, s.id) };
}

/** Play an existing section again at position `at` (the same section: editing one changes both). */
export function repeatSection(p: Project, id: string, at: number): Project {
  return sectionById(p, id) ? { ...p, arrangement: insert(p.arrangement, at, id) } : p;
}

/** Remove one place in the song. A section that no longer plays anywhere is deleted. */
export function removeFromSong(p: Project, index: number): Project {
  const arrangement = p.arrangement.filter((_, i) => i !== index);
  return { ...p, arrangement, sections: p.sections.filter((s) => arrangement.includes(s.id)) };
}

/** Move one place in the song earlier (-1) or later (+1). */
export function moveInSong(p: Project, index: number, by: -1 | 1): Project {
  const to = index + by;
  if (to < 0 || to >= p.arrangement.length) return p;
  const arrangement = [...p.arrangement];
  [arrangement[index], arrangement[to]] = [arrangement[to], arrangement[index]];
  return { ...p, arrangement };
}

export const renameSection = (p: Project, id: string, name: string): Project =>
  withSection(p, id, (s) => ({ ...s, name }));

/** Change a section's length. Longer repeats the bar pattern of each track; shorter cuts the end. */
export function setSectionBars(p: Project, id: string, bars: number): Project {
  return withSection(p, id, (s) => ({
    ...s,
    bars,
    parts: Object.fromEntries(
      Object.entries(s.parts).map(([t, on]) => [t, Array.from({ length: bars }, (_, i) => on[i % on.length])]),
    ),
  }));
}

/**
 * Set which bars of a section a track plays in. `null`, or no bar at all, takes the track out of the section.
 */
export function setPart(p: Project, sectionId: string, trackId: string, bars: boolean[] | null): Project {
  return withSection(p, sectionId, (s) => {
    const parts = { ...s.parts };
    if (bars && bars.some(Boolean)) parts[trackId] = bars;
    else delete parts[trackId];
    return { ...s, parts };
  });
}

/** Put a track in a section, playing in every bar (used for new tracks). */
export const addToSection = (p: Project, sectionId: string, trackId: string): Project => {
  const s = sectionById(p, sectionId);
  return s ? setPart(p, sectionId, trackId, everyBar(s.bars)) : p;
};

/** Forget a deleted track in every section. */
export const removeTrackFromSong = (p: Project, trackId: string): Project => ({
  ...p,
  sections: p.sections.map((s) => {
    if (!(trackId in s.parts)) return s;
    const parts = { ...s.parts };
    delete parts[trackId];
    return { ...s, parts };
  }),
});

export const songBars = (p: Project): number =>
  p.arrangement.reduce((sum, id) => sum + (sectionById(p, id)?.bars ?? 0), 0);

// ---------------- Playhead ----------------

/** Where playback is, for the playheads. */
export interface PlayPosition {
  /** Sixteenth-note step within the bar (0–15). */
  step: number;
  /**
   * Bar for the tracks' loops, 0 to MAX_BARS - 1. Each track takes it modulo its own length
   * (bar % track.bars): every loop length divides MAX_BARS, so they all stay in line.
   */
  bar: number;
  /** When a song (or one of its sections) is playing: where in it. */
  song?: {
    /** Position in the arrangement. */
    index: number;
    sectionId: string;
    /** Bar within the section (0-based). */
    bar: number;
    /** Bar within the whole song (0-based). */
    songBar: number;
  };
}

/**
 * Turn Strudel's cycle count (1 cycle = 1 bar) into a playhead position.
 *
 * In a song, arrange() squeezes each section into its slot, so a section starts its tracks' loops
 * from their bar 1. On the p-th time through the whole song, a section of c bars is at its own bar
 * p × c + (bar within the slot), which is what the tracks' loops follow.
 *
 * `only`: playback is one section on repeat (that section's code on its own, so cycle n is its bar n).
 */
export function locate(p: Project, cycle: number, only?: { index: number; sectionId: string }): PlayPosition {
  const step = Math.floor((cycle % 1) * STEPS_PER_BAR);
  const whole = Math.floor(cycle);
  const loopSection = only && sectionById(p, only.sectionId);
  if (loopSection) {
    const bar = whole % loopSection.bars;
    return { step, bar: whole % MAX_BARS, song: { ...only, bar, songBar: bar } };
  }
  const total = songBars(p);
  if (!isSong(p) || total === 0) return { step, bar: whole % MAX_BARS };

  const pass = Math.floor(whole / total);
  let offset = whole % total;
  const songBar = offset;
  for (let index = 0; index < p.arrangement.length; index++) {
    const s = sectionById(p, p.arrangement[index]);
    if (!s) continue;
    if (offset < s.bars) {
      const sectionCycle = pass * s.bars + offset;
      return { step, bar: sectionCycle % MAX_BARS, song: { index, sectionId: s.id, bar: offset, songBar } };
    }
    offset -= s.bars;
  }
  return { step, bar: whole % MAX_BARS };
}
