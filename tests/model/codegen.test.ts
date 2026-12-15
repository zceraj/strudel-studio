import { describe, expect, it } from 'vitest';
import {
  CHORD_STYLES,
  DRUM_KITS,
  DRUM_PIECES,
  INSTRUMENTS,
  STEPS_PER_BAR,
  chordProgression,
  createDrumTrack,
  createInstrumentTrack,
  generateCode,
  loopToMini,
  notesToMini,
  stepsToMini,
  trackToCode,
  type ChordBlock,
  type Project,
  type Track,
} from '../../src/model';
import { validateStrudel } from '../helpers/strudelSyntax';

const project = (tracks: Track[], bpm = 120): Project => ({ name: 'test', bpm, tracks, sections: [], arrangement: [] });
const at = (...steps: number[]) => Array.from({ length: STEPS_PER_BAR }, (_, i) => steps.includes(i));
/** Steps across several bars: at(...) for each bar, joined. */
const bars = (...each: boolean[][]) => each.flat();
const blocks = (list: Array<[number, number, number]>): ChordBlock[] =>
  list.map(([degree, start, len]) => ({ degree, start, len }));

describe('C4: drum code mirrors the grid', () => {
  it('groups steps by beat and collapses silent beats', () => {
    expect(stepsToMini(at(0, 4).map((on) => (on ? 'bd' : '~')))).toBe('[bd ~ ~ ~] [bd ~ ~ ~] ~ ~');
  });

  it('layers rows with commas, adds the sample number and the kit', () => {
    const t = createDrumTrack({ kit: 'RolandTR909' });
    t.rows[0].steps = at(0);
    t.rows[1] = { ...t.rows[1], variant: 2, steps: at(4) };
    expect(trackToCode(t)).toBe('s("[bd ~ ~ ~] ~ ~ ~, ~ [sd:2 ~ ~ ~] ~ ~").bank("RolandTR909")');
  });

  it('leaves out drums the kit does not have, and empty rows', () => {
    const t = createDrumTrack({ kit: '' }); // the default kit has no open hi-hat
    t.rows[3].steps = at(0); // oh
    expect(trackToCode(t)).toBeNull();
  });

  it('adds .gain() only when the volume is not 1', () => {
    const t = createDrumTrack({ volume: 0.5 });
    t.rows[0].steps = at(0);
    expect(trackToCode(t)).toBe('s("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808").gain(0.5)');
  });
});

describe('C4: notes code', () => {
  it('writes notes in the same column as a chord', () => {
    const notes = [60, 64, 67].map((midi) => ({ midi, step: 0, len: 1 }));
    expect(notesToMini(notes)).toBe('[[c4,e4,g4] ~ ~ ~] ~ ~ ~');
  });

  it('holds longer notes with "_" and splits overlapping notes into lanes', () => {
    const notes = [
      { midi: 48, step: 0, len: 3 },
      { midi: 52, step: 2, len: 2 },
    ];
    expect(notesToMini(notes)).toBe('c3 _ _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~, ~ ~ e3 _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~');
  });

  it('adds the guitar tone as a sample number and synth controls only for synths', () => {
    const gtr = createInstrumentTrack('guitar', {
      mode: 'notes',
      tone: 2,
      fm: 3,
      notes: [{ midi: 60, step: 0, len: 1 }],
    });
    expect(trackToCode(gtr)).toBe('note("[c4 ~ ~ ~] ~ ~ ~").s("gtr:2")');
    const bass = createInstrumentTrack('synthbass', { fm: 3, vibrato: 4, notes: [{ midi: 36, step: 0, len: 1 }] });
    expect(trackToCode(bass)).toBe('note("[c2 ~ ~ ~] ~ ~ ~").s("sawtooth").fm(3).vib(4).vibmod(0.3)');
  });
});

describe('C4: chord code', () => {
  const piano = (chords: ChordBlock[], extra = {}) => createInstrumentTrack('piano', { chords, ...extra });

  it('writes one chord per bar inside < >', () => {
    expect(
      chordProgression(
        piano(
          blocks([
            [0, 0, 8],
            [4, 8, 8],
            [5, 16, 8],
            [3, 24, 8],
          ]),
        ),
      ),
    ).toBe('<C G Am F>');
  });

  it('uses the coarsest grid that fits each bar', () => {
    const t = piano(
      blocks([
        [0, 0, 8],
        [4, 8, 8],
        [5, 16, 4],
        [2, 20, 4],
        [3, 24, 2],
        [4, 26, 6],
      ]),
    );
    expect(chordProgression(t)).toBe('<C G [Am Em] [F G _ _]>');
  });

  it('holds a chord with "_" and rests where there is no chord', () => {
    expect(chordProgression(piano(blocks([[3, 0, 6]])))).toBe('<[F _ _ ~] ~ ~ ~>');
  });

  it('splits a chord that crosses a bar line', () => {
    expect(chordProgression(piano(blocks([[0, 4, 8]])))).toBe('<[~ C] [C ~] ~ ~>');
  });

  it('follows the key and uses 7th chords when asked', () => {
    const t = piano(
      blocks([
        [0, 0, 8],
        [4, 8, 8],
        [5, 16, 8],
        [3, 24, 8],
      ]),
      { root: 7, sevenths: true },
    );
    expect(chordProgression(t)).toBe('<G^7 D7 Em7 C^7>');
    expect(
      chordProgression(
        piano(
          blocks([
            [0, 0, 8],
            [3, 8, 8],
          ]),
          { scale: 'minor', root: 9 },
        ),
      ),
    ).toBe('<Am Em ~ ~>');
  });

  it('writes the play style and range', () => {
    const chords = blocks([[0, 0, 8]]);
    expect(trackToCode(piano(chords, { style: 'hold' }))).toBe('chord("<C ~ ~ ~>").voicing().s("piano")');
    expect(trackToCode(piano(chords))).toBe('chord("<C ~ ~ ~>").struct("x x x x").voicing().s("piano")');
    expect(trackToCode(piano(chords, { style: 'arp', range: 4 }))).toBe(
      'n("0 1 2 3 4 5 6 7").chord("<C ~ ~ ~>").anchor("c4").voicing().s("piano")',
    );
  });

  it('a track with no chords plays nothing', () => {
    expect(trackToCode(piano([]))).toBeNull();
  });
});

describe('C4: the whole program', () => {
  it('outputs silence for an empty project', () => {
    expect(generateCode(project([]))).toBe('setcpm(120/4) // 120 BPM, 4 beats per cycle\nsilence');
  });

  it('layers tracks with stack() and a comment per track', () => {
    const d = createDrumTrack();
    d.rows[0].steps = at(0);
    const p = createInstrumentTrack('piano', { chords: blocks([[0, 0, 8]]) });
    expect(generateCode(project([d, p]))).toBe(
      [
        'setcpm(120/4) // 120 BPM, 4 beats per cycle',
        'stack(',
        '  // Drums',
        '  s("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808"),',
        '  // Grand Piano',
        '  chord("<C ~ ~ ~>").struct("x x x x").voicing().s("piano")',
        ')',
      ].join('\n'),
    );
  });

  it('F12: muted tracks are left out, and soloed tracks play alone', () => {
    const a = createInstrumentTrack('piano', { chords: blocks([[0, 0, 8]]) });
    const b = createInstrumentTrack('harp', { chords: blocks([[3, 0, 8]]), solo: true });
    expect(generateCode(project([a, b]))).not.toContain('piano');
    expect(generateCode(project([{ ...a }, { ...b, solo: false, muted: true }]))).not.toContain('harp');
  });
});

describe('loop length: each track loops on its own number of bars', () => {
  it('writes only the repeating part of a loop', () => {
    expect(loopToMini(['C', 'C', 'C', 'C'])).toBe('C');
    expect(loopToMini(['C', 'G', 'C', 'G'])).toBe('<C G>');
    expect(loopToMini(['C', 'G', 'Am', 'F'])).toBe('<C G Am F>');
  });

  it('writes runs of the same bar once with "!", but writes single words out', () => {
    const a = '[bd ~ ~ ~] ~ ~ ~';
    const b = '[bd ~ ~ ~] ~ [bd bd bd bd] ~';
    expect(loopToMini([a, a, a, b])).toBe(`<[${a}]!3 [${b}]>`);
    expect(loopToMini(['C', '~', '~', '~'])).toBe('<C ~ ~ ~>');
    expect(loopToMini(['~ ~ ~ ~', a])).toBe(`<~ [${a}]>`);
  });

  it('a drum loop that is the same every bar comes out like a 1-bar loop', () => {
    const t = createDrumTrack({ bars: 4 });
    t.rows[0].steps = bars(at(0), at(0), at(0), at(0));
    expect(trackToCode(t)).toBe('s("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808")');
  });

  it('a drum fill in bar 4 changes only that row', () => {
    const t = createDrumTrack({ bars: 4 });
    t.rows[0].steps = bars(at(0, 8), at(0, 8), at(0, 8), at(0, 8));
    t.rows[1].steps = bars(at(4, 12), at(4, 12), at(4, 12), at(4, 12, 13, 14, 15));
    expect(trackToCode(t)).toBe(
      's("[bd ~ ~ ~] ~ [bd ~ ~ ~] ~, <[~ [sd ~ ~ ~] ~ [sd ~ ~ ~]]!3 [~ [sd ~ ~ ~] ~ [sd sd sd sd]]>").bank("RolandTR808")',
    );
  });

  it('writes a 2-bar melody as two items in < >', () => {
    const notes = [
      { midi: 60, step: 0, len: 4 },
      { midi: 67, step: 16, len: 4 },
    ];
    expect(notesToMini(notes, 2)).toBe('<[c4 _ _ _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~] [g4 _ _ _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~]>');
    expect(notesToMini([{ midi: 60, step: 0, len: 1 }], 2)).toBe('<[[c4 ~ ~ ~] ~ ~ ~] ~>');
  });

  it('plays a note held across a bar line again at the start of the next bar', () => {
    expect(notesToMini([{ midi: 60, step: 14, len: 4 }], 2)).toBe(
      '<[~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ c4 _] [c4 _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~]>',
    );
  });

  it('chord timelines follow the track length', () => {
    const t = (n: number, list: Array<[number, number, number]>) =>
      createInstrumentTrack('piano', { bars: n, chords: blocks(list) });
    expect(chordProgression(t(1, [[0, 0, 8]]))).toBe('C');
    expect(
      chordProgression(
        t(1, [
          [0, 0, 4],
          [4, 4, 4],
        ]),
      ),
    ).toBe('[C G]');
    expect(
      chordProgression(
        t(2, [
          [0, 0, 8],
          [4, 8, 8],
        ]),
      ),
    ).toBe('<C G>');
    expect(
      chordProgression(
        t(8, [
          [0, 0, 8],
          [3, 56, 8],
        ]),
      ),
    ).toBe('<C ~ ~ ~ ~ ~ ~ F>');
  });

  it('tracks of different lengths are layered in one stack()', () => {
    const d = createDrumTrack();
    d.rows[0].steps = at(0);
    const bass = createInstrumentTrack('synthbass', {
      bars: 2,
      notes: [
        { midi: 36, step: 0, len: 16 },
        { midi: 43, step: 16, len: 16 },
      ],
    });
    const p = createInstrumentTrack('piano', {
      chords: blocks([
        [0, 0, 8],
        [4, 8, 8],
        [5, 16, 8],
        [3, 24, 8],
      ]),
    });
    const code = generateCode(project([d, bass, p]));
    expect(code).toContain('s("[bd ~ ~ ~] ~ ~ ~")');
    expect(code).toContain('note("<[c2 _ _ _ _ _ _ _ _ _ _ _ _ _ _ _] [g2 _ _ _ _ _ _ _ _ _ _ _ _ _ _ _]>")');
    expect(code).toContain('chord("<C G Am F>")');
    expect(() => validateStrudel(code)).not.toThrow();
  });
});

describe('C4 / C6: every option produces code Strudel can parse, using only supported features', () => {
  const ok = (tracks: Track[]) => expect(() => validateStrudel(generateCode(project(tracks)))).not.toThrow();

  it.each(Object.keys(DRUM_KITS).map((k) => [k || 'default']))('every drum and sample number in kit %s', (label) => {
    const kit = label === 'default' ? '' : label;
    const t = createDrumTrack({
      kit,
      rows: Object.entries(DRUM_KITS[kit]).map(([piece, count]) => ({
        piece,
        variant: (count ?? 1) - 1,
        steps: at(0, 5, 10),
      })),
    });
    expect(Object.keys(DRUM_PIECES)).toEqual(expect.arrayContaining(t.rows.map((r) => r.piece)));
    ok([t, createDrumTrack({ volume: 1.2, rows: [{ piece: 'bd', variant: 0, steps: at(3) }] })]);
  });

  it.each(Object.keys(INSTRUMENTS))('instrument %s in notes and every chord style, key and range', (id) => {
    const notes = [
      { midi: 60, step: 0, len: 1 },
      { midi: 64, step: 0, len: 3 },
      { midi: 61, step: 8, len: 8 },
    ];
    ok([createInstrumentTrack(id, { mode: 'notes', notes, tone: 1, fm: 2, vibrato: 3, volume: 0.7 })]);
    for (const style of Object.keys(CHORD_STYLES)) {
      for (const [root, scale, sevenths, range] of [
        [0, 'major', false, 5],
        [6, 'minor', true, 4],
        [10, 'blues', true, 6],
      ] as const) {
        const chords = blocks([
          [0, 0, 3],
          [5, 3, 5],
          [1, 8, 1],
          [4, 9, 11],
          [2, 28, 4],
        ]);
        ok([createInstrumentTrack(id, { chords, style, root, scale, sevenths, range }), createDrumTrack()]);
      }
    }
  });

  it.each([2, 4, 8])('drum, notes and chord loops of %i bars', (n) => {
    const d = createDrumTrack({ bars: n });
    d.rows[0].steps = Array.from({ length: n * STEPS_PER_BAR }, (_, i) => i % 4 === 0);
    d.rows[1].steps = Array.from({ length: n * STEPS_PER_BAR }, (_, i) => i === n * STEPS_PER_BAR - 1);
    const notes = [
      { midi: 60, step: 0, len: 1 },
      { midi: 64, step: 0, len: 1 },
      { midi: 62, step: 14, len: 6 },
      { midi: 65, step: n * STEPS_PER_BAR - 2, len: 2 },
    ];
    const chords = blocks([
      [0, 0, 3],
      [5, 6, 5],
      [3, n * 8 - 1, 1],
    ]);
    ok([
      d,
      createInstrumentTrack('sax', { bars: n, notes }),
      createInstrumentTrack('sax', { bars: n, notes: notes.map((x) => ({ ...x, len: 1 })) }),
      createInstrumentTrack('piano', { bars: n, chords }),
    ]);
  });
});
