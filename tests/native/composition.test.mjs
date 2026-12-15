import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createProject,
  createDrumTrack,
  createInstrumentTrack,
  createTrackFromSpec,
  createExample,
  duplicateTrack,
  moveTrack,
  removeTrackFromSong,
  addSection,
  addToSection,
  repeatSection,
  locate,
  generateCode,
  trackToCode,
  programLines,
  serializeProject,
  parseProject,
  validateProject,
  DRAFT_KEY,
  writeDraft,
  readDraft,
  resizeTrack,
  DRUM_KITS,
  INSTRUMENTS,
  CHORD_STYLES,
} from '../../src/model/index.ts';

test('F4/F6/D3: fresh projects and tracks have independent, collision-resistant ids', () => {
  const ids = new Set();
  for (let i = 0; i < 500; i++) {
    const p = createProject(),
      t = createDrumTrack();
    ids.add(t.id);
    ids.add(p.sections[0].id);
    assert.equal(
      t.rows.every((r) => r.steps.length === 16 && !r.steps.some(Boolean)),
      true,
    );
  }
  assert.equal(ids.size, 1000);
  const a = createDrumTrack(),
    b = createDrumTrack();
  a.rows[0].steps[0] = true;
  assert.equal(b.rows[0].steps[0], false);
});
test('F6: external drag data cannot create unsupported instruments', () => {
  for (const spec of ['instrument:missing', 'instrument:piano:bad', 'text', '__proto__']) {
    assert.throws(() => createTrackFromSpec(spec));
  }
});
test('F9/C4: missing kit sounds are omitted without deleting their patterns', () => {
  const t = createDrumTrack({ kit: '' });
  t.rows[3].steps[0] = true;
  assert.equal(trackToCode(t), null);
  t.kit = 'RolandTR808';
  assert.match(trackToCode(t), /oh/);
  assert.equal(t.rows[3].steps[0], true);
});
test('F22/D3: duplication deep-copies patterns and every section part', () => {
  const p = createExample();
  const copy = duplicateTrack(p, p.tracks[0].id);
  assert.equal(copy.tracks.length, p.tracks.length + 1);
  assert.notEqual(copy.tracks[1].id, p.tracks[0].id);
  copy.tracks[1].rows[0].steps[0] = false;
  copy.sections[0].parts[copy.tracks[1].id][0] = false;
  assert.equal(p.tracks[0].rows[0].steps[0], true);
  assert.equal(p.sections[0].parts[p.tracks[0].id][0], true);
});
test('F22: track order changes code order and deletion cleans section references', () => {
  const p = createExample(),
    id = p.tracks[0].id;
  const moved = moveTrack(p, id, 1);
  assert.equal(moved.tracks[1].id, id);
  assert.ok(generateCode(moved).indexOf('Warm bass') < generateCode(moved).indexOf('Pocket drums'));
  const removed = removeTrackFromSong({ ...moved, tracks: moved.tracks.filter((t) => t.id !== id) }, id);
  assert.equal(
    removed.sections.every((s) => !(id in s.parts)),
    true,
  );
  assert.doesNotThrow(() => validateProject(removed));
  assert.equal(moveTrack(p, id, -1), p);
});
test('F12: empty and all-muted projects produce silence; solo has precedence', () => {
  const p = createExample();
  assert.match(generateCode(createProject()), /silence$/);
  assert.match(generateCode({ ...p, tracks: p.tracks.map((t) => ({ ...t, muted: true })) }), /silence$/);
  p.tracks[1].solo = true;
  const code = generateCode(p);
  assert.match(code, /sawtooth/);
  assert.doesNotMatch(code, /piano|bank\(/);
});
test('D1/D2/F21: versioned JSON round-trip preserves all music and generated code', () => {
  let p = createExample();
  p = addSection(p, 1, p.sections[0].id);
  p = repeatSection(p, p.sections[0].id, 2);
  const file = parseProject(serializeProject(p, '2026-12-07T16:00:00.000Z'));
  assert.deepEqual(file.project, p);
  assert.equal(generateCode(file.project), generateCode(p));
  assert.equal(file.savedAt, '2026-12-07T16:00:00.000Z');
});
test('F14/C5: successful draft save restores; quota failure retains last saved bytes', () => {
  let stored = null;
  const storage = {
    getItem: () => stored,
    setItem: (key, value) => {
      assert.equal(key, DRAFT_KEY);
      stored = value;
    },
  };
  const p = createExample();
  writeDraft(storage, p);
  const before = stored;
  const throwing = {
    ...storage,
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.throws(() => writeDraft(throwing, { ...p, bpm: 90 }), /quota/);
  assert.equal(stored, before);
  assert.deepEqual(readDraft(storage).project, p);
});
test('C5: corrupt storage reads never overwrite existing bytes', () => {
  const raw = '{broken';
  let writes = 0;
  const storage = {
    getItem: () => raw,
    setItem: () => {
      writes++;
    },
  };
  assert.throws(() => readDraft(storage), /valid JSON/);
  assert.equal(writes, 0);
});
test('N1: malformed, unsupported and oversized composition files are rejected', () => {
  const raw = serializeProject(createExample());
  assert.throws(() => parseProject('not json'));
  assert.throws(() => parseProject(raw.replace('"version": 1', '"version": 999')), /Unsupported/);
  assert.throws(() => parseProject(' '.repeat(2_000_001)), /2 MB/);
});
test('N1: import rejects missing references, duplicate ids and mismatched step lengths', () => {
  const mutations = [
    (p) => p.arrangement.push('missing'),
    (p) => {
      p.sections[0].parts.missing = Array(8).fill(true);
    },
    (p) => p.tracks.push(structuredClone(p.tracks[0])),
    (p) => p.tracks[0].rows[0].steps.pop(),
    (p) => {
      p.tracks[0].volume = Number.NaN;
    },
    (p) => {
      p.tracks[1].instrument = '__proto__';
    },
    (p) => {
      p.tracks[1].notes[0].len = 10000;
    },
    (p) => p.tracks[2].chords.push({ degree: 0, start: 0, len: 8 }),
    (p) => {
      p.sections[0].id = '__proto__';
    },
    (p) => {
      p.name = 'name\nexecute()';
    },
  ];
  for (const mutate of mutations) {
    const p = createExample();
    mutate(p);
    assert.throws(() => validateProject(p), undefined, String(mutate));
  }
});
test('N1: unknown executable-looking properties are discarded, never evaluated', () => {
  const p = createExample();
  const clean = validateProject({ ...p, code: 'throw new Error("do not evaluate")', injected: { run: true } });
  assert.deepEqual(clean, p);
  assert.equal('code' in clean, false);
});
test('N2: arrangements and section-loop playheads stay within their musical bounds', () => {
  let p = addSection(createExample(), 1);
  p = addToSection(p, p.sections[1].id, p.tracks[1].id);
  assert.equal(locate(p, 8.5).song.sectionId, p.sections[1].id);
  assert.equal(locate(p, 8.5).step, 8);
  assert.equal(locate(p, 17).song.index, 0);
  const only = { index: 1, sectionId: p.sections[1].id };
  assert.equal(locate(p, 9.25, only).song.bar, 1);
  assert.equal(locate(p, 9.25, only).step, 4);
});
test('F8/F10/C4: held notes, chord styles and synth effects produce different expressions', () => {
  const t = createInstrumentTrack('synthbass', {
    notes: [{ midi: 36, step: 0, len: 4 }],
    fm: 2,
    vibrato: 3,
    volume: 0.5,
  });
  assert.match(trackToCode(t), /c2 _ _ _/);
  assert.match(trackToCode(t), /\.fm\(2\)\.vib\(3\)\.vibmod\(0.3\)\.gain\(0.5\)/);
  assert.equal(resizeTrack(t, 2).notes.length, 2);
  const piano = createInstrumentTrack('piano', { chords: [{ degree: 0, start: 0, len: 8 }], fm: 8 });
  assert.doesNotMatch(trackToCode(piano), /\.fm/);
  assert.match(trackToCode(piano), /chord\(/);
});
test('C4: every catalog option generates JavaScript syntax (not a Strudel or audio test)', () => {
  for (const kit of Object.keys(DRUM_KITS)) {
    const t = createDrumTrack({ kit });
    for (const row of t.rows) row.steps[0] = true;
    assert.doesNotThrow(
      () => new Function(generateCode({ ...createProject(), tracks: [t], sections: [], arrangement: [] })),
    );
  }
  for (const id of Object.keys(INSTRUMENTS)) {
    for (const style of Object.keys(CHORD_STYLES)) {
      const t = createInstrumentTrack(id, { mode: 'chords', style, chords: [{ degree: 4, start: 0, len: 8 }] });
      assert.doesNotThrow(
        () => new Function(generateCode({ ...createProject(), tracks: [t], sections: [], arrangement: [] })),
      );
    }
  }
});
test('D4/F13: highlighted code lines concatenate to the exact playback program', () => {
  const p = createExample();
  assert.equal(
    programLines(p)
      .map((l) => l.text)
      .join('\n'),
    generateCode(p),
  );
  assert.ok(programLines(p).some((l) => l.trackId === p.tracks[0].id));
});
