/**
 * Short previews: what you hear when you click a key, a chord or a drum cell.
 * These go straight to the audio engine and don't change the project.
 */
import {
  CHORD_SETS,
  INSTRUMENTS,
  chordFamily,
  kitCount,
  type DrumRow,
  type DrumTrack,
  type InstrumentTrack,
} from '../model';
import { preview } from './strudelEngine';

const quiet = (p: Promise<void>) =>
  void p.catch((error: unknown) => {
    window.dispatchEvent(new CustomEvent('strudel-sous:audio-error', { detail: error }));
  });

/** The sound name and variant Strudel needs for an instrument ("gtr" + n: 2 for distorted guitar). */
function instrumentVoice(t: InstrumentTrack) {
  const inst = INSTRUMENTS[t.instrument];
  return inst.tones && t.tone > 0 ? { s: inst.sound, n: t.tone } : { s: inst.sound };
}

export function previewNotes(t: InstrumentTrack, midis: number[], duration = 0.6) {
  const gain = (t.volume * 0.8) / Math.max(1, midis.length / 2);
  quiet(preview(midis.map((note) => ({ ...instrumentVoice(t), note, gain, duration }))));
}

/** A simple close voicing of a chord for previews (the playing pattern uses Strudel's own voicing()). */
export function chordPreviewNotes(t: InstrumentTrack, degree: number): number[] {
  const set = CHORD_SETS[chordFamily(t.scale)];
  const pc = (t.root + set.iv[degree]) % 12;
  const third = set.q[degree] === 'm' ? 3 : 4;
  const anchor = (t.range + 1) * 12;
  let root = pc;
  while (root + 12 + 7 <= anchor) root += 12;
  const notes = [root, root + third, root + 7];
  if (t.sevenths) notes.push(root + (set.q7[degree] === '^7' ? 11 : 10));
  return notes;
}

export const previewChord = (t: InstrumentTrack, degree: number) => previewNotes(t, chordPreviewNotes(t, degree), 0.8);

export function previewDrum(t: DrumTrack, row: DrumRow) {
  if (!kitCount(t.kit, row.piece)) return;
  const s = t.kit ? `${t.kit}_${row.piece}` : row.piece;
  quiet(preview([{ s, n: row.variant, gain: t.volume * 0.9, duration: 0.5 }]));
}
