import { MAX_BARS, STEPS_PER_BAR, sectionById, songBars, type Project } from '../model';

export const SEEK_STEP = 1 / STEPS_PER_BAR;
export interface TimelineSection {
  index: number;
  id: string;
  name: string;
  start: number;
  bars: number;
}
export function timelineSections(project: Project): TimelineSection[] {
  let start = 0;
  return project.arrangement.flatMap((id, index) => {
    const s = sectionById(project, id);
    if (!s) return [];
    const result = { index, id, name: s.name, start, bars: s.bars };
    start += s.bars;
    return [result];
  });
}
export const playbackBars = (p: Project, only?: { sectionId: string }) =>
  (only && sectionById(p, only.sectionId)?.bars) ||
  songBars(p) ||
  Math.max(1, ...p.tracks.map((t) => t.bars), p.tracks.length ? 0 : MAX_BARS);
export function wrapCycle(cycle: number, bars: number): number {
  if (!Number.isFinite(cycle) || !Number.isFinite(bars) || bars <= 0) return 0;
  return ((cycle % bars) + bars) % bars;
}
export function seekCycle(cycle: number, bars: number): number {
  if (!Number.isFinite(cycle)) return 0;
  return Math.max(0, Math.min(Math.round(cycle / SEEK_STEP) * SEEK_STEP, Math.max(0, bars - SEEK_STEP)));
}
export const cycleSeconds = (cycle: number, bpm: number) => (cycle * 240) / bpm;
export function formatPlaybackTime(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10 + 1e-7),
    hours = Math.floor(tenths / 36000);
  const minutes = Math.floor(tenths / 600) % 60,
    secs = Math.floor(tenths / 10) % 60;
  return (
    (hours ? hours + ':' + String(minutes).padStart(2, '0') : String(Math.floor(tenths / 600))) +
    ':' +
    String(secs).padStart(2, '0') +
    '.' +
    (tenths % 10)
  );
}
