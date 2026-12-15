import {
  BAR_OPTIONS,
  SECTION_BAR_OPTIONS,
  CHORD_STYLES,
  DRUM_KITS,
  DRUM_PIECES,
  INSTRUMENTS,
  SCALES,
  STEPS_PER_BAR,
  EIGHTHS_PER_BAR,
} from './catalog';
import type { DrumRow, Project, Section, Track } from './types';

export const DRAFT_KEY = 'strudel-sous:draft:v1';
export const MAX_FILE_BYTES = 2_000_000;
export const LIMITS = { tracks: 32, sections: 64, arrangement: 128, notes: 2048, chords: 64 };
export interface CompositionFile {
  format: 'strudel-sous';
  version: 1;
  savedAt: string;
  project: Project;
}
type Obj = Record<string, unknown>;
const fail = (path: string): never => {
  throw new Error('Invalid composition: ' + path);
};
function object(v: unknown, path: string): Obj {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(path + ' must be an object');
  return v as Obj;
}
function list(v: unknown, max: number, path: string): unknown[] {
  if (!Array.isArray(v) || v.length > max) return fail(path + ' has too many or invalid entries');
  return v;
}
function number(v: unknown, min: number, max: number, path: string, integer = false): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v)))
    return fail(path + ' is out of range');
  return v;
}
function text(v: unknown, max: number, path: string): string {
  if (
    typeof v !== 'string' ||
    !v.trim() ||
    v.length > max ||
    Array.from(v).some((c) => c.charCodeAt(0) < 32 || [127, 8232, 8233].includes(c.charCodeAt(0)))
  )
    return fail(path + ' must be a short, single-line name');
  return v;
}
function bool(v: unknown, path: string): boolean {
  return typeof v === 'boolean' ? v : fail(path + ' must be true or false');
}
function choice<T extends string | number>(v: unknown, values: readonly T[], path: string): T {
  return values.includes(v as T) ? (v as T) : fail(path + ' is unsupported');
}
function id(v: unknown, path: string): string {
  const value = text(v, 100, path);
  if (!/^[a-zA-Z0-9_-]+$/.test(value) || ['__proto__', 'prototype', 'constructor'].includes(value)) return fail(path);
  return value;
}
const flags = (v: unknown, size: number, path: string): boolean[] => {
  const items = list(v, size, path);
  if (items.length !== size) return fail(path + ' has the wrong length');
  return items.map((x) => bool(x, path));
};

/** Rebuild from supported values only. Imported strings never become executable code. */
export function validateProject(value: unknown): Project {
  const p = object(value, 'project');
  const ids = new Set<string>();
  const tracks: Track[] = list(p.tracks, LIMITS.tracks, 'tracks').map((value) => {
    const t = object(value, 'track');
    const trackId = id(t.id, 'track id');
    if (ids.has(trackId)) return fail('duplicate track id');
    ids.add(trackId);
    const bars = choice(t.bars, BAR_OPTIONS, 'track bars');
    const base = {
      id: trackId,
      name: text(t.name, 80, 'track name'),
      bars,
      muted: bool(t.muted, 'mute'),
      solo: bool(t.solo, 'solo'),
      volume: number(t.volume, 0, 1.5, 'volume'),
    };
    if (t.type === 'drums') {
      const kit = choice(t.kit, Object.keys(DRUM_KITS), 'drum kit');
      const pieces = new Set<string>();
      const rows: DrumRow[] = list(t.rows, Object.keys(DRUM_PIECES).length, 'drum rows').map((value) => {
        const r = object(value, 'drum row');
        const piece = choice(r.piece, Object.keys(DRUM_PIECES), 'drum sound');
        if (pieces.has(piece)) return fail('duplicate drum row');
        pieces.add(piece);
        return {
          piece,
          variant: number(r.variant, 0, 1024, 'sample variant', true),
          steps: flags(r.steps, bars * STEPS_PER_BAR, 'drum steps'),
        };
      });
      return { ...base, type: 'drums', kit, rows };
    }
    if (t.type !== 'instrument') return fail('track type');
    const instrument = choice(t.instrument, Object.keys(INSTRUMENTS), 'instrument');
    const mode = choice(t.mode, ['chords', 'notes'], 'editing mode');
    const notes = list(t.notes, LIMITS.notes, 'notes').map((value) => {
      const n = object(value, 'note');
      const step = number(n.step, 0, bars * STEPS_PER_BAR - 1, 'note position', true);
      return {
        midi: number(n.midi, 12, 119, 'note pitch', true),
        step,
        len: number(n.len, 1, bars * STEPS_PER_BAR - step, 'note length', true),
      };
    });
    const chords = list(t.chords, LIMITS.chords, 'chords')
      .map((value) => {
        const c = object(value, 'chord');
        const start = number(c.start, 0, bars * EIGHTHS_PER_BAR - 1, 'chord position', true);
        return {
          degree: number(c.degree, 0, 5, 'chord degree', true),
          start,
          len: number(c.len, 1, bars * EIGHTHS_PER_BAR - start, 'chord length', true),
        };
      })
      .sort((a, b) => a.start - b.start);
    if (chords.some((c, i) => i > 0 && c.start < chords[i - 1].start + chords[i - 1].len))
      return fail('overlapping chords');
    return {
      ...base,
      type: 'instrument',
      instrument,
      mode,
      root: number(t.root, 0, 11, 'key', true),
      scale: choice(t.scale, Object.keys(SCALES), 'scale'),
      octave: number(t.octave, 0, 6, 'octave', true),
      tone: number(t.tone, 0, Math.max(0, (INSTRUMENTS[instrument].tones?.length ?? 1) - 1), 'tone', true),
      fm: number(t.fm, 0, 8, 'FM'),
      vibrato: number(t.vibrato, 0, 8, 'vibrato'),
      notes,
      chords,
      sevenths: bool(t.sevenths, 'sevenths'),
      style: choice(t.style, Object.keys(CHORD_STYLES), 'chord style'),
      range: choice(t.range, [4, 5, 6], 'chord range'),
    };
  });
  const sectionIds = new Set<string>();
  const sections: Section[] = list(p.sections, LIMITS.sections, 'sections').map((value) => {
    const s = object(value, 'section');
    const sectionId = id(s.id, 'section id');
    if (sectionIds.has(sectionId)) return fail('duplicate section id');
    sectionIds.add(sectionId);
    const bars = choice(s.bars, SECTION_BAR_OPTIONS, 'section bars');
    const entries = Object.entries(object(s.parts, 'section parts')).map(([key, v]) => {
      if (!ids.has(key)) return fail('section refers to a missing track');
      return [key, flags(v, bars, 'section part')] as const;
    });
    return { id: sectionId, name: text(s.name, 80, 'section name'), bars, parts: Object.fromEntries(entries) };
  });
  const arrangement = list(p.arrangement, LIMITS.arrangement, 'arrangement').map((value) => {
    const sectionId = id(value, 'arrangement section');
    return sectionIds.has(sectionId) ? sectionId : fail('arrangement refers to a missing section');
  });
  if (sections.some((s) => !arrangement.includes(s.id))) return fail('section is not in the arrangement');
  return {
    name: text(p.name, 80, 'composition name'),
    bpm: number(p.bpm, 60, 180, 'tempo', true),
    tracks,
    sections,
    arrangement,
  };
}

export function serializeProject(project: Project, savedAt = new Date().toISOString()): string {
  const file: CompositionFile = { format: 'strudel-sous', version: 1, savedAt, project: validateProject(project) };
  return JSON.stringify(file, null, 2);
}
export function parseProject(raw: string): CompositionFile {
  if (new TextEncoder().encode(raw).length > MAX_FILE_BYTES) throw new Error('Composition file exceeds 2 MB.');
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('This is not a valid JSON composition file.');
  }
  const file = object(value, 'file');
  if (file.format !== 'strudel-sous' || file.version !== 1)
    throw new Error('Unsupported composition format or version.');
  if (typeof file.savedAt !== 'string' || !Number.isFinite(Date.parse(file.savedAt))) return fail('save timestamp');
  return { format: 'strudel-sous', version: 1, savedAt: file.savedAt, project: validateProject(file.project) };
}
export type DraftStorage = Pick<Storage, 'getItem' | 'setItem'>;
export function readDraft(storage: DraftStorage): CompositionFile | null {
  const raw = storage.getItem(DRAFT_KEY);
  return raw == null ? null : parseProject(raw);
}
/** A single atomic setItem: a failed write leaves the prior saved draft intact. */
export function writeDraft(storage: DraftStorage, project: Project, savedAt = new Date().toISOString()): string {
  const raw = serializeProject(project, savedAt);
  storage.setItem(DRAFT_KEY, raw);
  return savedAt;
}
