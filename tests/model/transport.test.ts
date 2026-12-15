import { expect, it } from 'vitest';
import { createProject, addSection, repeatSection, setSectionBars } from '../../src/model';
import {
  cycleSeconds,
  formatPlaybackTime,
  playbackBars,
  seekCycle,
  timelineSections,
  wrapCycle,
} from '../../src/controller/transport';
import { prepareSeekPattern, type SeekPattern } from '../../src/controller/seekPattern';
// The installed Strudel package publishes JS, without declarations for these pure entry points.
// @ts-expect-error No upstream .d.ts for pattern.mjs.
import { pure, slowcat, stack, arrange } from '@strudel/core/pattern.mjs';
// @ts-expect-error No upstream .d.ts for timespan.mjs.
import TimeSpan from '@strudel/core/timespan.mjs';

it('GUI-R14: timeline lists each reused occurrence and its cumulative bar offset', () => {
  let p = createProject();
  p = setSectionBars(p, p.arrangement[0], 2);
  p = addSection(p, 1);
  p = setSectionBars(p, p.arrangement[1], 4);
  p = repeatSection(p, p.arrangement[0], 2);
  expect(timelineSections(p).map(({ index, start, bars }) => [index, start, bars])).toEqual([
    [0, 0, 2],
    [1, 2, 4],
    [2, 6, 2],
  ]);
  expect(playbackBars(p)).toBe(8);
  expect(playbackBars(p, { sectionId: p.arrangement[1] })).toBe(4);
});
it('GUI-R14: step snapping, edge clamping and long-song wrapping are finite and bounded', () => {
  expect(seekCycle(8, 8)).toBe(7.9375);
  expect(seekCycle(1.13, 8)).toBe(1.125);
  expect(seekCycle(-5, 8)).toBe(0);
  expect(seekCycle(NaN, 8)).toBe(0);
  expect(wrapCycle(8193.5, 8192)).toBe(1.5);
  expect(wrapCycle(-0.25, 8)).toBe(7.75);
  expect(wrapCycle(Infinity, 8)).toBe(0);
});
it('GUI-R14: duration comes from musical bars and tempo, including hour-long arrangements', () => {
  expect(cycleSeconds(16, 120)).toBe(32);
  expect(cycleSeconds(16, 60)).toBe(64);
  expect(formatPlaybackTime(32.125)).toBe('0:32.1');
  expect(formatPlaybackTime(3661.9)).toBe('1:01:01.9');
});

interface Event {
  value: unknown;
  whole: { begin: number; end: number };
  part: { begin: number; end: number };
  hasOnset: () => boolean;
}
interface Query extends SeekPattern {
  queryArc: (begin: number, end: number) => Event[];
}
const seek = (p: Query, at: number) => prepareSeekPattern(p, at, (a, b) => new TimeSpan(a, b)) as Query;
const values = (p: Query, begin: number, end: number) =>
  p
    .queryArc(begin, end)
    .filter((h) => h.hasOnset())
    .map((h) => h.value);

it('GUI-R14: actual Strudel pattern queries shift all layers, sections and reused sections together', () => {
  const groove = stack(pure('bd').fast(4), slowcat(pure('c4'), pure('d4')));
  const p = arrange([2, groove], [1, pure(['g4', 'b4', 'd5'])], [2, groove]) as Query;
  const before = values(p, 0, 5);
  for (const at of [0, 1, 2, 3, 4, 5, 8, 11.25]) {
    const shifted = seek(p, at);
    expect(values(shifted, 0.25, 0.75)).toEqual(values(p, at + 0.25, at + 0.75));
    expect(shifted.queryArc(0, 0.01).length).toBeGreaterThan(0);
  }
  expect(values(p, 0, 5)).toEqual(before); // no mutation of the source pattern
});
it('GUI-R14: a held note/chord is chased once with its remaining duration, not retriggered on every query', () => {
  const p = slowcat(pure(['c4', 'e4', 'g4']), pure('d4')) as Query;
  const shifted = seek(p, 0.5);
  const [held] = shifted.queryArc(0, 0.1);
  expect(held.hasOnset()).toBe(true);
  expect([+held.whole.begin, +held.whole.end]).toEqual([0, 0.5]);
  expect(values(shifted, 0.1, 0.2)).toEqual([]);
  expect(values(shifted, 0.5, 0.6)).toEqual(['d4']);
  expect(prepareSeekPattern(p, 0, (a, b) => new TimeSpan(a, b))).toBe(p);
});
