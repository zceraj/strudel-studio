# Playback transport implementation

GUI-R14 and GUI-R15, December 8, 2026.

## Installed-engine investigation

The lockfile installs @strudel/web 1.3.0 and @strudel/core 1.2.6. The implementation was based on the installed upstream source, rather than assuming a seek API from another release.

- @strudel/core/cyclist.mjs exposes start, stop, setPattern, setCps and now. It has no setCycle method. stop resets its query origin; start can await an asynchronous beforeStart.
- @strudel/core/repl.mjs accepts editPattern and evaluate(code, autostart). @strudel/web forwards evaluate(code, false), returns the initialized repl, and exposes hush.
- Pattern.early(offset) queries the original pattern at the chosen offset. Applying it after the full stack/arrange evaluation shifts all instruments and occurrences together.
- Superdough resetGlobalEffects disconnects orbit/bus/output nodes and recreates the destination graph. Its trigger captures its output bus before an asynchronous sample load, so a late old sample connects to the disconnected graph.
- Cyclist.now has output lookahead. getCycle reads its cps, latency and clock.duration and subtracts the positive latency-minus-query-duration lead. Those timing properties are optional in the adapter contract; the current installed engine was verified against actual Web Audio onset time.

The source files above are installed dependency paths, available after npm ci; they are not vendored or modified. Upstream project: https://codeberg.org/uzu/strudel. The unchanged lockfile pins the verified dependency resolution. Re-check these contracts before upgrading Strudel.

## One seek transaction

1. Keep the chosen cursor outside the Project. Snap explicit input to 1/16 cycle and clamp to the last step of the song/section scope.
2. During active playback, invalidate the previous intent immediately, hush the scheduler and disconnect its output graph. Coalesce pointer/key scrubbing for 45 ms.
3. Serialize adapter evaluation. Set the offset, evaluate the same generated program with autostart=false, and transform the completed pattern through editPattern.
4. If a held note or chord spans the new origin, clamp its whole/part onset to zero once and preserve its remaining duration. Later scheduler fragments do not retrigger it.
5. Start the existing repl scheduler only for the current intent. If evaluation or asynchronous start became stale, hush/reset it before processing the next serialized operation.
6. Poll the actual scheduler clock plus offset for the visual cursor. Tempo changes use that clock's updated cps. Display wraps within one pass; Stop retains the absolute phase for later Play.

At no point does seeking rewrite track notes, chord blocks, drum steps, section masks, generated source, saved JSON or Undo history. Only deliberate composition edits can change those. Live edits keep the existing 150 ms debounce and update the running pattern without resetting its offset.

## Editing selection and following

App owns manual selection, a pinned loop occurrence and the Follow playback preference. Tracks derive their displayed section from the playing occurrence while following is on. Selecting a section card during playback turns following off; it does not seek or change a pinned loop. Re-enabling following changes the view only.

The timeline Section selector uses arrangement occurrence indices, so repeated definitions are distinct destinations. Its bar field is one-based and absolute within the current song/section scope. Whole song exits a section loop independently of the editing selection. Changing playback scope resets to the beginning; a stopped scope change does not start audio.

## Timing and audio limits

One cycle remains one four-beat bar; seconds = cycles × 240 / BPM. The display is the current musical position and duration of one pass at the current tempo, not wall-clock listening time accumulated across tempo changes. The song/section repeats indefinitely. Explicit seeks are sixteenth-note musical positions; the scheduler clock and Stop/resume retain finer time.

Seeking has a short restart gap: the scrub debounce plus Strudel's roughly 100 ms output scheduling latency and any initialization/sample loading. It is not gapless DJ scrubbing. Old tails are intentionally cut. Chased held notes/chords re-attack their envelopes; sampled waveforms start at their trigger, not an arbitrary sample-frame offset. Prior effects state, sample waveform progress and physical acoustic tails cannot be reconstructed. Silent disconnected nodes may finish their bounded scheduled lifetime internally before collection.

The first Play still unlocks an AudioContext synchronously in the gesture. Seeking during active playback reuses that context. Actual iOS/Safari interruption/resumption and delayed remote sample fetches require manual testing. Strudel can log some lazy sample failures internally without rejecting evaluation; a successful Play status is not proof that every sample loaded.

## Verification evidence

- Pure helpers check cumulative offsets for reused occurrences, bounds, wrapping and time/tempo conversion.
- Tests query real installed Strudel Pattern objects for drums, held voices, arranged/reused sections and offsets, without mutating the source pattern.
- Native adapter tests fake the library/context to exercise initialization failure, stale evaluation, rapid seek replacement, Stop during asynchronous start, invalid input and latency compensation.
- Component tests check cursor selection, no history/draft changes, exact bar/occurrence navigation, coalescing, loop scope, tempo, following and absolute phase after a complete pass.
- Browser interaction tests use real native mouse/keyboard controls, and a 128-occurrence/4096-bar arrangement at phone/narrow widths.
- Two browser cases use the real engine, generated note/chord programs and a decoded local synthetic drum WAV. They measure selected pitches/chord classes, matching oscillator/sample starts, remaining held duration, nonzero output, silence of disconnected output, one AudioContext, latest seeks and live tempo. A cursor-to-onset comparison verifies timing compensation.

Raw measurements: ../verification/refinement-real-audio-seek.json and refinement-real-chord-seek.json. Human listening, remote sample availability and other browser engines are not inferred from those measurements.

Valid plain-loop imports with no section arrangement still show the playback timeline; their occurrence selector is disabled. Derived track activity and section-only code are memoized so clock-driven rendering does not repeatedly scan unchanged musical data.
