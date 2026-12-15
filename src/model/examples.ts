import { createDrumTrack, createInstrumentTrack, createProject } from './project';
import { addToSection } from './song';
import type { Project } from './types';

/** Original starter composition; built through the same model as users' edits. */
export function createExample(): Project {
  const drums = createDrumTrack({ name: 'Pocket drums', volume: 0.65 });
  const hits = [[0, 8, 10], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14], [15]];
  drums.rows = drums.rows.map((r, i) => ({ ...r, steps: r.steps.map((_, step) => hits[i].includes(step)) }));
  const bass = createInstrumentTrack('synthbass', {
    name: 'Warm bass',
    volume: 0.35,
    bars: 2,
    notes: [
      { midi: 36, step: 0, len: 6 },
      { midi: 43, step: 8, len: 4 },
      { midi: 41, step: 16, len: 6 },
      { midi: 43, step: 24, len: 4 },
    ],
  });
  const piano = createInstrumentTrack('piano', {
    volume: 0.4,
    chords: [0, 4, 5, 3].map((degree, i) => ({ degree, start: i * 8, len: 8 })),
    style: 'offbeat',
  });
  let p = { ...createProject(), name: 'Pocket pastry', bpm: 104, tracks: [drums, bass, piano] };
  for (const t of p.tracks) p = addToSection(p, p.sections[0].id, t.id);
  return p;
}
