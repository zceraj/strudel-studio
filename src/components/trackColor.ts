import { INSTRUMENTS, type Track } from '../model';

/** CSS class that sets var(--type): drums, or the instrument's category (keys, mallets, strings, winds, synths). */
export const trackColor = (t: Track): string =>
  t.type === 'drums' ? 'type-drums' : `cat-${INSTRUMENTS[t.instrument].category}`;

/** Short description shown under the editor title. */
export function trackSubtitle(t: Track): string {
  if (t.type === 'drums') return 'Drum kit';
  const inst = INSTRUMENTS[t.instrument];
  return `${inst.synth ? `Synth · ${inst.sound}` : 'Sampled instrument'} · ${t.mode === 'chords' ? 'Chords' : 'Notes'}`;
}
