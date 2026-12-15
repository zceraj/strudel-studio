import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useProject } from '../../src/controller/useProject';
import {
  createDrumTrack,
  createInstrumentTrack,
  createProject,
  createTrackFromSpec,
  resizeLosesContent,
  resizeTrack,
  type DrumTrack,
  type InstrumentTrack,
} from '../../src/model';

describe('F4: a new project starts from scratch', () => {
  it('has a default name and tempo and no tracks', () => {
    const p = createProject();
    expect(p.name).toBe('Song');
    expect(p.bpm).toBeGreaterThan(0);
    expect(p.tracks).toEqual([]);
    // The song is there from the start: one empty section that new tracks join.
    expect(p.sections).toMatchObject([{ name: 'Intro', bars: 8, parts: {} }]);
    expect(p.arrangement).toEqual([p.sections[0].id]);
  });

  it('new tracks have nothing filled in: no drum hits, no notes, no chords', () => {
    const d = createDrumTrack();
    expect(d.rows.length).toBeGreaterThan(0);
    expect(d.rows.every((r) => r.steps.every((s) => !s))).toBe(true);
    for (const id of ['piano', 'guitar', 'synthbass', 'sax']) {
      const t = createInstrumentTrack(id);
      expect(t.notes).toEqual([]);
      expect(t.chords).toEqual([]);
    }
  });

  it('piano and guitar open in the Chords view, bass and winds in Notes', () => {
    expect(createInstrumentTrack('piano').mode).toBe('chords');
    expect(createInstrumentTrack('guitar').mode).toBe('chords');
    expect(createInstrumentTrack('synthbass').mode).toBe('notes');
    expect(createInstrumentTrack('sax').mode).toBe('notes');
  });
});

describe('D3: each track keeps its own id, instrument, sound, pattern and settings', () => {
  it('gives every new track a unique id', () => {
    const ids = Array.from({ length: 50 }, (_, i) => (i % 2 ? createDrumTrack() : createInstrumentTrack()).id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('creates tracks with all required properties', () => {
    expect(createDrumTrack()).toEqual({
      id: expect.any(String),
      type: 'drums',
      name: 'Drums',
      kit: expect.any(String),
      rows: expect.any(Array),
      bars: 1,
      muted: false,
      solo: false,
      volume: 1,
    });
    expect(createInstrumentTrack('harp')).toMatchObject({
      type: 'instrument',
      name: 'Harp',
      instrument: 'harp',
      muted: false,
      solo: false,
      volume: 1,
    });
  });

  it('keeps each track independent of the others', () => {
    const a = createDrumTrack();
    const b = createDrumTrack();
    a.rows[0].steps[0] = true;
    expect(b.rows[0].steps[0]).toBe(false);
  });

  it('creates tracks from the sidebar tiles', () => {
    expect(createTrackFromSpec('drums').type).toBe('drums');
    expect(createTrackFromSpec('instrument:marimba')).toMatchObject({ type: 'instrument', instrument: 'marimba' });
  });
});

describe('D4: changes to the model keep the generated code in sync', () => {
  const setup = () => {
    const { result } = renderHook(() => useProject());
    const drums = createDrumTrack();
    act(() => result.current.addTrack(drums));
    return { result, id: drums.id };
  };
  const drums = (r: ReturnType<typeof setup>['result']) => r.current.project.tracks[0] as DrumTrack;

  it('starts with silence', () => {
    const { result } = renderHook(() => useProject());
    expect(result.current.code).toBe('setcpm(110/4) // 110 BPM, 4 beats per cycle\nsilence');
  });

  it('updates the code when a drum step changes', () => {
    const { result, id } = setup();
    const rows = drums(result).rows.map((r, i) => (i === 0 ? { ...r, steps: r.steps.map((_, j) => j === 0) } : r));
    act(() => result.current.updateTrack(id, { rows }));
    expect(result.current.code).toContain('s("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808")');
  });

  it('F9: changing the kit updates .bank()', () => {
    const { result, id } = setup();
    const rows = drums(result).rows.map((r, i) => (i === 0 ? { ...r, steps: r.steps.map((_, j) => j === 0) } : r));
    act(() => result.current.updateTrack(id, { rows, kit: 'RolandTR909' }));
    expect(result.current.code).toContain('.bank("RolandTR909")');
    expect(result.current.code).not.toContain('RolandTR808');
  });

  it('F10: tempo and volume changes appear in the code', () => {
    const { result, id } = setup();
    const rows = drums(result).rows.map((r, i) => (i === 0 ? { ...r, steps: r.steps.map((_, j) => j === 0) } : r));
    act(() => {
      result.current.setBpm(90);
      result.current.updateTrack(id, { rows, volume: 0.6 });
    });
    expect(result.current.code).toContain('setcpm(90/4)');
    expect(result.current.code).toContain('.gain(0.6)');
  });

  it('F6: adding tracks puts them at the bottom and layers them with stack()', () => {
    const { result } = setup();
    const piano = createInstrumentTrack('piano', { chords: [{ degree: 0, start: 0, len: 8 }] });
    act(() => {
      result.current.updateTrack(result.current.project.tracks[0].id, {
        rows: drums(result).rows.map((r) => ({ ...r, steps: r.steps.map((_, j) => j === 4) })),
      });
      result.current.addTrack(piano);
    });
    expect(result.current.project.tracks.map((t) => t.name)).toEqual(['Drums', 'Grand Piano']);
    expect(result.current.code).toContain('stack(');
    expect((result.current.project.tracks[1] as InstrumentTrack).chords).toHaveLength(1);
  });

  it('F22: removing a track removes it from the project data and the code', () => {
    const { result } = setup();
    const piano = createInstrumentTrack('piano', { chords: [{ degree: 0, start: 0, len: 8 }] });
    act(() => result.current.addTrack(piano));
    expect(result.current.code).toContain('piano');
    act(() => result.current.removeTrack(piano.id));
    expect(result.current.project.tracks).toHaveLength(1);
    expect(result.current.code).not.toContain('piano');
  });
});

describe('loop length per track', () => {
  it('drums and Notes tracks start as 1-bar loops, Chords tracks as 4 bars', () => {
    expect(createDrumTrack().bars).toBe(1);
    expect(createDrumTrack().rows[0].steps).toHaveLength(16);
    expect(createInstrumentTrack('synthbass').bars).toBe(1);
    expect(createInstrumentTrack('piano').bars).toBe(4);
  });

  it('a longer loop repeats what is already there, so it sounds the same', () => {
    const d = createDrumTrack();
    d.rows[0].steps = d.rows[0].steps.map((_, i) => i === 0);
    const longer = resizeTrack(d, 4) as Partial<DrumTrack>;
    expect(longer.bars).toBe(4);
    expect(longer.rows![0].steps).toHaveLength(64);
    expect(longer.rows![0].steps.flatMap((on, i) => (on ? [i] : []))).toEqual([0, 16, 32, 48]);

    const t = createInstrumentTrack('sax', { notes: [{ midi: 60, step: 2, len: 3 }] });
    expect((resizeTrack(t, 2) as Partial<InstrumentTrack>).notes).toEqual([
      { midi: 60, step: 2, len: 3 },
      { midi: 60, step: 18, len: 3 },
    ]);
    const p = createInstrumentTrack('piano', { bars: 2, chords: [{ degree: 0, start: 0, len: 16 }] });
    expect((resizeTrack(p, 4) as Partial<InstrumentTrack>).chords).toEqual([
      { degree: 0, start: 0, len: 16 },
      { degree: 0, start: 16, len: 16 },
    ]);
  });

  it('a shorter loop cuts the end, and reports when that loses something', () => {
    const p = createInstrumentTrack('piano', {
      chords: [
        { degree: 0, start: 0, len: 12 },
        { degree: 4, start: 16, len: 8 },
      ],
    });
    expect(resizeLosesContent(p, 2)).toBe(true);
    expect((resizeTrack(p, 1) as Partial<InstrumentTrack>).chords).toEqual([{ degree: 0, start: 0, len: 8 }]);
    expect(resizeLosesContent(createInstrumentTrack('piano', { chords: [{ degree: 0, start: 0, len: 8 }] }), 1)).toBe(
      false,
    );
    const d = createDrumTrack({ bars: 2 });
    d.rows[0].steps = d.rows[0].steps.map((_, i) => i === 20);
    expect(resizeLosesContent(d, 1)).toBe(true);
    expect((resizeTrack(d, 1) as Partial<DrumTrack>).rows![0].steps).toEqual(Array(16).fill(false));
  });
});
