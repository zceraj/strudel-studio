/** Minimal public Strudel pattern contracts used to move the transport without editing code/data. */
export interface SeekSpan {
  begin: { valueOf(): number };
  end: { valueOf(): number };
}
export interface SeekHap {
  whole?: SeekSpan;
  part: SeekSpan;
  withSpan: (change: (span: SeekSpan) => SeekSpan) => SeekHap;
}
export interface SeekPattern {
  early: (cycles: number) => SeekPattern;
  withHap: (change: (hap: SeekHap) => SeekHap) => SeekPattern;
}
/** Query the original music at the requested offset. Re-attack a held event spanning the cursor
 * with its remaining duration, once at transport zero; later fragments have no new onset.
 */
export function prepareSeekPattern(
  pattern: SeekPattern,
  cycles: number,
  span: (begin: number, end: number) => SeekSpan,
): SeekPattern {
  if (!cycles) return pattern;
  return pattern
    .early(cycles)
    .withHap((hap) =>
      hap.whole && +hap.whole.begin < 0 && +hap.whole.end > 0
        ? hap.withSpan((part) => span(Math.max(0, +part.begin), +part.end))
        : hap,
    );
}
