import { describe, expect, it } from 'vitest';
import {
  createExample,
  createProject,
  DRAFT_KEY,
  duplicateTrack,
  generateCode,
  moveTrack,
  parseProject,
  readDraft,
  serializeProject,
  validateProject,
  writeDraft,
} from '../../src/model';

describe('F14/F16/F21/D1/D2: portable compositions and browser drafts', () => {
  it('round-trips every track setting, nested pattern, section and generated program', () => {
    const p = createExample();
    const parsed = parseProject(serializeProject(p));
    expect(parsed.project).toEqual(p);
    expect(generateCode(parsed.project)).toBe(generateCode(p));
  });
  it('writes a save timestamp and restores it with the complete model', () => {
    const p = createExample();
    const at = writeDraft(localStorage, p);
    expect(readDraft(localStorage)).toMatchObject({ savedAt: at, project: p });
  });
  it('C5: a storage failure leaves the prior save intact and the edited model available', () => {
    const p = createExample();
    writeDraft(localStorage, p);
    const before = localStorage.getItem(DRAFT_KEY);
    const edited = { ...p, bpm: 90 };
    expect(() =>
      writeDraft(
        {
          getItem: () => before,
          setItem: () => {
            throw new Error('quota');
          },
        },
        edited,
      ),
    ).toThrow('quota');
    expect(localStorage.getItem(DRAFT_KEY)).toBe(before);
    expect(edited.bpm).toBe(90);
  });
  it('N1: rejects corrupt files, future versions and references to missing tracks', () => {
    expect(() => parseProject('{')).toThrow();
    expect(() => parseProject('{"format":"strudel-sous","version":9}')).toThrow(/Unsupported/);
    const p = createExample();
    p.sections[0].parts.missing = Array(8).fill(true);
    expect(() => validateProject(p)).toThrow(/missing track/);
  });
  it('F22: copies are independent and reordering preserves section participation', () => {
    const p = createExample();
    const copy = duplicateTrack(p, p.tracks[0].id);
    const t = copy.tracks[1];
    expect(t.id).not.toBe(p.tracks[0].id);
    if (t.type !== 'drums') throw new Error('Expected drum copy');
    t.rows[0].steps[0] = false;
    expect(p.tracks[0].type === 'drums' && p.tracks[0].rows[0].steps[0]).toBe(true);
    expect(moveTrack(copy, t.id, -1).sections).toEqual(copy.sections);
    expect(validateProject(createProject()).tracks).toEqual([]);
  });
});
