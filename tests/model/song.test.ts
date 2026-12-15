import { describe, expect, it } from 'vitest';
import {
  STEPS_PER_BAR,
  addSection,
  addToSection,
  createDrumTrack,
  createInstrumentTrack,
  createProject,
  generateCode,
  isSong,
  locate,
  moveInSong,
  removeFromSong,
  removeTrackFromSong,
  repeatSection,
  setPart,
  setSectionBars,
  songBars,
  startSong,
  toIdentifier,
  type Project,
} from '../../src/model';
import { validateStrudel } from '../helpers/strudelSyntax';

/** A drum track with a kick on beat 1, and a 4-bar piano progression. */
function twoTracks(): Project {
  const drums = createDrumTrack();
  drums.rows[0].steps = drums.rows[0].steps.map((_, i) => i === 0);
  const piano = createInstrumentTrack('piano', {
    chords: [0, 4, 5, 3].map((degree, b) => ({ degree, start: b * 8, len: 8 })),
  });
  // A project before it has a song (createProject() starts one), so each test builds the song itself.
  return { ...createProject(), bpm: 120, tracks: [drums, piano], sections: [], arrangement: [] };
}
const ids = (p: Project) => p.tracks.map((t) => t.id);

describe('sections and the arrangement', () => {
  it('a project is a plain loop until you make a song', () => {
    const p = twoTracks();
    expect(isSong(p)).toBe(false);
    const song = startSong(p);
    expect(isSong(song)).toBe(true);
    expect(song.sections).toHaveLength(1);
    expect(song.sections[0]).toMatchObject({ name: 'Intro', bars: 8 });
    // Every track plays in every bar of the first section.
    for (const id of ids(p)) expect(song.sections[0].parts[id]).toEqual(Array(8).fill(true));
  });

  it('adds empty sections, copies, and repeats, with names in order', () => {
    let p = startSong(twoTracks());
    const intro = p.sections[0].id;
    p = addSection(p, 1); // empty
    p = addSection(p, 2, intro); // copy of the intro
    p = repeatSection(p, intro, 3);
    expect(p.sections.map((s) => s.name)).toEqual(['Intro', 'Verse', 'Chorus']);
    expect(p.sections[1].parts).toEqual({});
    expect(p.sections[2].parts).toEqual(p.sections[0].parts);
    expect(p.sections[2].parts).not.toBe(p.sections[0].parts); // a copy, not the same object
    expect(p.arrangement).toEqual([intro, p.sections[1].id, p.sections[2].id, intro]);
    expect(songBars(p)).toBe(32);
  });

  it('removing a place in the song deletes a section only when it plays nowhere else', () => {
    let p = startSong(twoTracks());
    const intro = p.sections[0].id;
    p = repeatSection(addSection(p, 1), intro, 2); // intro, verse, intro
    p = removeFromSong(p, 0);
    expect(p.sections).toHaveLength(2); // the intro still plays at the end
    p = removeFromSong(p, 1);
    expect(p.sections.map((s) => s.name)).toEqual(['Verse']);
    p = removeFromSong(p, 0);
    expect(isSong(p)).toBe(false); // back to a plain loop
  });

  it('moves sections earlier and later', () => {
    let p = addSection(startSong(twoTracks()), 1);
    const [a, b] = p.arrangement;
    p = moveInSong(p, 0, 1);
    expect(p.arrangement).toEqual([b, a]);
    expect(moveInSong(p, 0, -1)).toBe(p); // already first
  });

  it('sets which bars a track plays in, and a section length change keeps the pattern', () => {
    let p = startSong(twoTracks());
    const s = p.sections[0].id;
    const [drums, piano] = ids(p);
    p = setPart(p, s, drums, [true, true, true, true, false, false, false, false]);
    p = setSectionBars(p, s, 16);
    expect(p.sections[0].parts[drums]).toEqual(
      [...Array(4).fill(true), ...Array(4).fill(false)].concat([...Array(4).fill(true), ...Array(4).fill(false)]),
    );
    p = setPart(p, s, piano, Array(16).fill(false)); // no bars at all = out of the section
    expect(p.sections[0].parts[piano]).toBeUndefined();
    p = addToSection(p, s, piano);
    expect(p.sections[0].parts[piano]).toEqual(Array(16).fill(true));
    p = removeTrackFromSong(p, piano);
    expect(p.sections[0].parts[piano]).toBeUndefined();
  });
});

describe('song code', () => {
  it('names each track, stacks each section, and arranges them', () => {
    let p = startSong(twoTracks());
    const intro = p.sections[0].id;
    const [drums] = ids(p);
    p = setPart(p, intro, drums, [true, true, true, true, false, false, false, false]);
    p = addSection(p, 1);
    p = addToSection(p, p.sections[1].id, drums);
    p = repeatSection(p, intro, 2);
    expect(generateCode(p)).toBe(
      [
        'setcpm(120/4) // 120 BPM, 4 beats per cycle',
        '',
        '// Tracks',
        'const drums = s("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808")',
        'const grandPiano = chord("<C G Am F>").struct("x x x x").voicing().s("piano")',
        '',
        '// Sections: the tracks that play in each part of the song',
        'const intro = stack(',
        '  drums.mask("<1 1 1 1 0 0 0 0>"),',
        '  grandPiano,',
        ')',
        'const verse = drums',
        '',
        '// The song: each section and how many bars it lasts',
        'arrange(',
        '  [8, intro],',
        '  [8, verse],',
        '  [8, intro],',
        ')',
      ].join('\n'),
    );
  });

  it('a section with nothing in it is silence, and one section can play on its own', () => {
    let p = addSection(startSong(twoTracks()), 1);
    const verse = p.sections[1].id;
    expect(generateCode(p)).toContain('const verse = silence');
    p = addToSection(p, verse, p.tracks[1].id);
    // On repeat, a section with no silenced bars is just its tracks: no consts, no arrange().
    expect(generateCode(p, { section: verse })).toBe(
      [
        'setcpm(120/4) // 120 BPM, 4 beats per cycle',
        '// Playing only "Verse", on repeat',
        '// Grand Piano',
        'chord("<C G Am F>").struct("x x x x").voicing().s("piano")',
      ].join('\n'),
    );
    // With a silenced bar it keeps the named form, so the mask has something to apply to.
    p = setPart(p, verse, p.tracks[1].id, [false, ...Array(7).fill(true)]);
    const code = generateCode(p, { section: verse });
    expect(code).not.toContain('arrange(');
    expect(code).not.toContain('const drums'); // only the tracks this section uses
    expect(code.trimEnd().endsWith('// Playing only "Verse", on repeat\nverse')).toBe(true);
  });

  it('a song of one section with every bar playing is written as plain layered tracks', () => {
    const p = startSong(twoTracks());
    expect(generateCode(p)).toBe(
      [
        'setcpm(120/4) // 120 BPM, 4 beats per cycle',
        'stack(',
        '  // Drums',
        '  s("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808"),',
        '  // Grand Piano',
        '  chord("<C G Am F>").struct("x x x x").voicing().s("piano")',
        ')',
      ].join('\n'),
    );
    // A track left out of the section is left out of the code.
    expect(generateCode(setPart(p, p.sections[0].id, p.tracks[0].id, null))).not.toContain('bd');
  });

  it('muted tracks leave every section', () => {
    const p = startSong(twoTracks());
    p.tracks[0] = { ...p.tracks[0], muted: true };
    expect(generateCode(p)).not.toContain('drums');
  });

  it('makes safe, unique names', () => {
    const used = new Set<string>();
    expect(toIdentifier('Grand Piano', 'track', used)).toBe('grandPiano');
    expect(toIdentifier('Grand Piano', 'track', used)).toBe('grandPiano2');
    expect(toIdentifier('808 bass!', 'track', used)).toBe('track808Bass');
    expect(toIdentifier('???', 'section', used)).toBe('section');
    expect(toIdentifier('Stack', 'section', used)).toBe('stack2'); // stack() is taken
    expect(toIdentifier('new', 'section', used)).toBe('new2'); // a JavaScript keyword
  });

  it('every song is code Strudel can parse', () => {
    let p = startSong(twoTracks());
    p = setSectionBars(p, p.sections[0].id, 32);
    p = setPart(
      p,
      p.sections[0].id,
      p.tracks[0].id,
      Array.from({ length: 32 }, (_, i) => i % 3 !== 0),
    );
    p = addSection(p, 1);
    p = repeatSection(p, p.sections[0].id, 2);
    p = { ...p, tracks: [...p.tracks, { ...p.tracks[0], id: 'dup', name: 'Drums' }] };
    p = addToSection(p, p.sections[1].id, 'dup');
    const result = validateStrudel(generateCode(p));
    expect(result.sections).toEqual([32, 8, 32]);
    expect(() => validateStrudel(generateCode(p, { section: p.sections[1].id }))).not.toThrow();
  });
});

describe('the playhead in a song', () => {
  const song = () => {
    let p = startSong(twoTracks()); // Intro: 8 bars
    p = addSection(p, 1);
    p = setSectionBars(p, p.sections[1].id, 4); // Verse: 4 bars
    return p; // 12 bars in all
  };

  it('without a song, the bar simply counts up', () => {
    expect(locate(twoTracks(), 9.5)).toEqual({ step: 8, bar: 1 });
  });

  it('finds the section and the bar within it', () => {
    const p = song();
    expect(locate(p, 3.25)).toMatchObject({ step: 4, bar: 3, song: { index: 0, bar: 3, songBar: 3 } });
    expect(locate(p, 9)).toMatchObject({ bar: 1, song: { index: 1, sectionId: p.sections[1].id, bar: 1, songBar: 9 } });
  });

  it('follows arrange(): each section starts its loops from bar 1, and carries on the next time round', () => {
    const p = song();
    // Second time through the song (cycle 12 = bar 1 of the intro again): the intro is at its own bar 8.
    expect(locate(p, 12)).toMatchObject({ bar: 8 % 8, song: { index: 0, bar: 0 } });
    // The verse (4 bars) the second time: its own bar 4 + 1 = 5, so a 2-bar loop is on its bar 2 (5 % 2 = 1).
    expect(locate(p, 21).bar % 2).toBe(1);
    expect(locate(p, 21).song).toMatchObject({ index: 1, bar: 1 });
  });

  it('a section on repeat counts its own bars', () => {
    const p = song();
    const only = { index: 1, sectionId: p.sections[1].id };
    expect(locate(p, 6 + 0.5, only)).toMatchObject({ step: STEPS_PER_BAR / 2, bar: 6, song: { index: 1, bar: 2 } });
  });
});
