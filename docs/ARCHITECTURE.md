# Composer architecture and state contracts

The original graded PDF is historical evidence. These diagrams describe this implementation.

## Playback

```mermaid
stateDiagram-v2
  [*] --> Stopped
  Stopped --> Loading: Play gesture / unlock context
  Loading --> Playing: latest program evaluates
  Loading --> Stopped: Stop / invalidate request
  Loading --> Error: load or evaluation failure
  Playing --> Loading: debounced visual edit
  Playing --> Stopped: Stop
  Loading --> Loading: newer edit supersedes pending program
  Playing --> Error: update evaluation fails
  Error --> Loading: Play retry
  Error --> Stopped: Stop
```

The adapter also invalidates pending previews on Stop. An in-flight evaluation cannot be aborted internally; its completion is hushed before the next serialized evaluation. Loading and Stop are visible even before the scheduler starts. The last shown model is retained after an execution error; playback stops rather than pretending an invalid update succeeded. Scheduler position, not a second independent musical clock, drives the visual playhead. Stop and seek disconnect the previous output/orbit graph, including audible tails and queued audio. Disconnected source nodes can finish internally and be collected; they cannot feed the new output. External lazy sample-loading failures can still be logged internally by Strudel without a rejected adapter promise; manual listening is necessary.

## Import and local persistence

```mermaid
stateDiagram-v2
  [*] --> Editing
  Editing --> Validating: choose JSON
  Validating --> Confirming: supported model
  Validating --> ImportError: corrupt / oversized / unsupported
  ImportError --> Editing: continue current work
  Confirming --> Editing: Cancel / Escape
  Confirming --> Replaced: Open composition
  Replaced --> Editing: stop audio / retain undo snapshot
  Editing --> Saved: Save draft / idle autosave
  Saved --> Editing: musical edit
  Editing --> SaveError: storage write fails
  SaveError --> Saved: successful explicit retry
  SaveError --> Editing: continue editing / export backup
```

Initialization reads one browser draft and validates it using the same schema as file imports. A corrupt draft is left in storage and disables automatic overwriting until explicit Save succeeds. Beforeunload is registered only while the model differs from its saved fingerprint. Browsers control the wording and availability of the native navigation warning. File/example replacement requires explicit confirmation even if a draft was saved, because auto-saving does not mean a user intended to discard that composition.

## Editing task contracts

| Task                                   | Controller/model transition             | Observable result / edge case                                                            |
| -------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------- |
| Click/drag an instrument               | createTrackFromSpec + addToSection      | Stable id, empty pattern, selected editor; invalid drop ignored                          |
| Toggle drum step                       | immutable row update                    | Hit/rest state, preview and generated sample pattern                                     |
| Change kit/sound                       | catalog selection                       | Patterns retained; missing sounds disabled/skipped; variant wrapped to new kit count     |
| Add/hold/remove notes                  | immutable note list                     | Grid/keyboard/code agree; lengths bounded by bar and next same-pitch note                |
| Musical typing/recording               | preview; optional step insertion        | Shift stacks a chord; cursor advances and wraps; dialogs/inputs excluded                 |
| Place/resize chords                    | bounded chord intervals                 | No overlap; key-dependent chord names and play style                                     |
| Track rename/duplicate/reorder/delete  | immutable transforms; reference cleanup | Independent nested copy, matching code order, undo recovery                              |
| Section add/copy/repeat/reorder/remove | song transforms                         | Copy is independent; repeat shares definition; last occurrence removal cleans definition |
| Resize track                           | repeat or trim musical content          | Shortening with musical loss asks first; cancel preserves content                        |
| Change section length/parts            | resize participation or toggle bar      | Mask and arrangement update; Undo restores a trimmed mask                                |
| View code                              | derive CodeLine[]                       | Exact playback program, selected-track metadata; collapse without changing music         |
| Undo/Redo                              | bounded past/present/future snapshots   | New edit clears redo; music only, not UI selection, engine state or save timestamp       |
| Clear workspace                        | confirmation then reset composition     | One empty Intro; name/tempo retained; playback stopped; Undo available                   |
| Load example                           | confirmation then createExample         | Original three-track composition; playback stopped; Undo available                       |

## Extension boundaries

Add supported instruments in the catalog and register their real sound sources in the adapter. Add new persisted fields to types, defaults, validation, code generation, controls and round-trip tests together. Add schema migrations rather than accepting future versions silently. Keep generated code unidirectional unless a deliberate, separately tested parser is introduced. Do not add a second audio timing model to drive playheads. Large compositions are bounded to keep validation/history predictable; exceeding a UI limit prevents additions rather than corrupting a draft.

## GUI redesign boundaries (December 8, 2026)

The earlier redesign was a view-layer revision. App still connects useProject and usePlayback; the model and project controller remain byte-for-byte unchanged. The later R14 refinement extends usePlayback and strudelEngine as described below. Menu visibility, search, collapsed categories, code wrapping and guide progress are ephemeral component state. They never enter the Project or history.

ActionMenu portals its popup into document.body to avoid clipping inside the track list. The trigger exposes expanded/controls state; the popup is an ordinary labelled group of native buttons, with arrow/Home/End shortcuts, Tab, Escape and outside dismissal. It deliberately does not claim ARIA menu semantics. TrackActions owns its rename input outside the popup so closing the disclosure does not destroy an active rename. ConfirmDialog retains focus containment, Escape cancellation and return to the initiating trigger. Clear now belongs to PlaybackControls: Cancel returns to Clear; confirmed reset focuses Undo.

The guide receives selected track and controlled step from App. It requests the same add/select behavior as the shelf. DrumEditor decorates only the actual Kick step-1/9 buttons while tip 2 is active. No tutorial-only rhythm or duplicate grid is used. Musical typing ignores inputs, dialogs and disclosure/guide containers, avoiding accidental previews from navigation keys.

Responsive behavior is local to component CSS and shared theme tokens. The code panel is a desktop column, a collapsible fixed overlay at 761–1200 px, and an in-flow panel on phones. Grids and keyboards scroll inside their own regions; global file/transport controls stay in a sticky chrome area. Arrangement editing contracts remain; the final audio transport adds seeking as described below.

## Final refinement boundaries

GUI-R01-R13 preserve model/controller modules, schema and audio semantics. R14/R15 extend only transport and view-following behavior; the schema, model and code generator remain unchanged. Clear confirmation moved from CompositionActions to PlaybackControls while App's existing reset callback still stops playback, clears tracks/sections and resets editor selection/loop. Track count derives directly from project.tracks.length.

DrumEditor uses four aligned columns: type, variation/state, steps and remove action. kitCount is unchanged: zero means unavailable; one means Single sound; larger counts enable the existing one-based stepper. Sample explanation visibility is transient UI state.

The measured 1440px drum overflow came from a remove button wider than its column, producing a one-pixel outer range. Correcting the column fits the control. The section lane contains playhead/focus vertically and scrolls sideways when needed. Genuine narrow-grid/long-arrangement overflow remains accessible.

The collapsed code strip is a full native button. Existing portal menus retain names, dismissal and keyboard behavior; trigger styling/target size changed. The spiral and skip link remain; redundant Workspace navigation is removed.

## Seek and follow transport (GUI-R14 / GUI-R15)

App keeps three view concerns separate: manual section selection, the occurrence pinned for section looping, and the currently displayed occurrence while following. The last is derived from locate(project, schedulerCycle, only). Track participation, ruler and editor playhead receive that section. Manual card selection pauses following during playback; toggling following never changes audio or the Project.

usePlayback owns transient cursor/intent/loading state. It keeps the absolute scheduler phase for Stop/resume and exposes a wrapped value for the visible timeline. Explicit seeking is snapped to sixteenth steps and bounded within the chosen song/section scope. Changing the loop scope resets to zero. Seeking does not call useProject, save a draft, or add history entries.

```mermaid
stateDiagram-v2
  Stopped --> Stopped: choose cursor / no audio
  Stopped --> Loading: Play from cursor
  Playing --> Seeking: seek / stop clock and disconnect output
  Loading --> Seeking: newer seek invalidates loading
  Seeking --> Seeking: coalesce latest target
  Seeking --> Loading: 45 ms / shifted pattern evaluation
  Loading --> Playing: latest evaluation and scheduler start
  Seeking --> Stopped: Stop / cancel timer
  Playing --> Stopped: Stop / retain absolute phase
  Loading --> Error: current request fails
  Error --> Loading: Play retry
```

The engine calls evaluate(code, false), applies prepareSeekPattern through initStrudel's editPattern callback, then starts the single scheduler only if the request is current. Explicit seeks and Stop hush the clock and reset the Superdough output/orbit graph. Stale evaluation/start completions are hushed before the next serialized operation. Offset plus the installed scheduler clock, corrected for its output lookahead, drives the indicator; no independent wall-time musical clock is added.

Pure helpers in transport.ts handle occurrences, bar/time conversion, wrapping and seek bounds. seekPattern.ts shifts the full stacked/arranged pattern and chases a held event at transport zero once, with its remaining duration. New controller/adapter tests exercise cancellation and real pattern queries. PLAYBACK_TRANSPORT.md details the verified audio behavior and limits.
