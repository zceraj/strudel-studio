import { createId } from './project';
import type { Project } from './types';

/** Independent nested patterns and the same section participation as the original. */
export function duplicateTrack(p: Project, id: string): Project {
  const at = p.tracks.findIndex((t) => t.id === id);
  if (at < 0) return p;
  const copy = structuredClone(p.tracks[at]);
  copy.id = createId();
  copy.name = (copy.name.slice(0, 70) + ' copy').trim();
  return {
    ...p,
    tracks: [...p.tracks.slice(0, at + 1), copy, ...p.tracks.slice(at + 1)],
    sections: p.sections.map((s) => ({
      ...s,
      parts: s.parts[id] ? { ...s.parts, [copy.id]: [...s.parts[id]] } : s.parts,
    })),
  };
}

export function moveTrack(p: Project, id: string, by: -1 | 1): Project {
  const at = p.tracks.findIndex((t) => t.id === id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= p.tracks.length) return p;
  const tracks = [...p.tracks];
  [tracks[at], tracks[to]] = [tracks[to], tracks[at]];
  return { ...p, tracks };
}
