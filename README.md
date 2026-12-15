# Strudel SOUS

**Northeastern University · GUI Programming · Fall 2026 · Group 4**

Zara Ceraj, Mateo Wu Chen, Alexandra Peterson, Chiara Wedd, Victor Kang-Wei Feng

Strudel lets people make music with code, but beginners must learn syntax, pattern notation and musical timing at the same time. A line of text does not readily reveal how a rhythm repeats or how several instruments fit together. Our primary audience is music-curious people with little or no coding experience; a secondary audience is programmers discovering musical composition.

Strudel SOUS is a visual composer and a bridge to the Strudel language. Users build rhythms in a drum grid, place chords on a timeline, or draw and record pitched notes. The corresponding read-only code stays visible and is the exact program passed to the audio adapter. The application opens directly into composition, with no account gate. A short guide, original starter composition, understandable track controls, local recovery and portable files address the problems observed during paper-prototype testing.

**Run it:** [Instructions.md](Instructions.md). **Evidence and test commands:** [Testing.md](Testing.md). **Scope decisions:** [Changelog.md](Changelog.md). **Actual verification status:** [verification/REFINEMENT_RESULTS.md](verification/REFINEMENT_RESULTS.md).

## Composer

- Click or drag instruments to add tracks. Select a track to edit it and highlight its code.
- Drum kits have separate drum rows, selectable sounds and sample variants; unavailable kit sounds are labelled and excluded from playback.
- Pitched instruments retain both Chords and Notes patterns; only the chosen mode plays. Piano-roll notes support lengths and drag-to-hold, a playable keyboard, musical typing and step recording. Chords support key, major/minor families, triads/sevenths, six play styles and voicing range.
- Each track has a loop length, volume, Mute and Solo. Rename, independently duplicate, reorder or delete tracks. Undo/Redo retains up to 50 prior composition edits in the current tab.
- Sections control track participation by bar. Create, copy, repeat, rename, resize, reorder or remove section occurrences and loop a selected section.
- Save one local draft, export/import versioned JSON, copy code or download the exact shown program as .strudel. No full project library.
- Purple branding, instrument-family colours, explicit hit markers, accessible control names, visible focus, smaller-screen layouts, reduced-motion support and light/dark system themes.

This is the **Modern & Playful GUI refinement** delivery, dated December 8, 2026. It is not a deployed release. The final verification report distinguishes component/model tests, real Chromium browser execution, native checks and human listening. The previous 73-check manual review (72 passes and one tutorial clarity concern) was supplied by Mateo; it is baseline evidence, not a completed manual review of this redesign.

The redesigned studio has a compact persistent transport; a searchable, collapsible sound shelf; compact track menus; numbered per-bar participation; a 16-step drum ruler with beat groups; labeled piano keys; slider-backed synth dials showing real values; and optional code wrapping. Help is a contextual, five-tip guide that opens a real drum editor and marks Kick steps 1 and 9. Project contains import/export and Load example. Clear workspace is next to Undo/Redo in the persistent transport; Cancel returns to Clear and confirmed clearing focuses Undo.

See [docs/GUI_REFINEMENT.md](docs/GUI_REFINEMENT.md) for final refinement decisions and acceptance criteria, [docs/GUI_REDESIGN.md](docs/GUI_REDESIGN.md) for design decisions and traceability, and [tests/manual/GUI_REGRESSION.md](tests/manual/GUI_REGRESSION.md) for the final human regression procedure. Before/after production screenshots are in [docs/screenshots](docs/screenshots).

## Architecture and rationale

The existing React 18 / TypeScript / Vite application and its MVC-inspired boundaries were extended. No Blockly dependency or backend was introduced: the existing purpose-built drum, chord and note editors express musical timing more directly and preserve teammates' substantial work.

```mermaid
flowchart TD
  V["React composer panels"] --> C["useProject controller"]
  C --> M["Project model and pure transformations"]
  M --> G["programLines code generation"]
  G --> P["Read-only code panel"]
  G --> A["usePlayback and Strudel adapter"]
  C --> D["Validated JSON and local draft"]
  A --> V
```

The model is the source of truth. UI components describe user intent; the controller applies immutable changes and owns bounded history. Pure model functions handle loop resizing, arrangement transformations, safe serialization and code generation. The code panel receives the same CodeLine array joined for playback. Direct previews use the selected model's voice; they do not change composition data.

Playback is an external side effect, isolated behind strudelEngine.ts. AudioContext creation/resume happens synchronously within the user's gesture. Lazy initialization registers Dirt samples first, then the drum, piano and VCSL manifests, so VCSL's pitched sax takes precedence. Request revisions reject stale load completions; serialized evaluation prevents overlapping updates from overtaking newer programs. usePlayback debounces live edits by 150 ms and polls the scheduler every 30 ms for the playhead. GUI-R14 adds a transient seek offset and pattern time shift, serialized non-autostart evaluation, scheduler restart and output-graph cancellation. Held events are re-attacked once with their remaining duration. The seek timeline and Follow playback preference do not enter saved music or Undo history. Initialization failures can be retried and evaluation callbacks are surfaced as errors. Sample downloads and audio hardware remain external dependencies.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for state diagrams, editing contracts and edge cases.

## Data and musical mapping

A Project contains name, BPM, ordered tracks, section definitions and an arrangement of section ids. A drum track contains kit, rows of sound/variant/boolean sixteenth-note steps, and common controls. An instrument track contains its catalog id, notes, chord blocks, active mode, key/scale and sound-specific settings. Section.parts maps stable track ids to one boolean per section bar. Duplicating a track deep-copies its music and participation; removing one cleans every section reference. UUID-based ids remain independent after imports and reloads.

| Visual control        | Generated Strudel                              | Timing/meaning                                                                |
| --------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------- |
| Drum cells            | s("[bd ~ ~ ~] ~ ~ ~")                          | 16 sixteenth steps in four beats; ~ rests                                     |
| Drum machine          | .bank("RolandTR808")                           | Catalogued sample bank                                                        |
| Sample number 3       | sd:2                                           | Display is one-based; Strudel variants are zero-based                         |
| Piano-roll pitches    | note("c4 _ ...").s("piano")                    | _ holds the previous event; overlapping notes use separate lanes              |
| Guitar tone           | .s("gtr:2")                                    | Three variants of the original guitar sample                                  |
| Chord blocks          | chord("<C G Am F>").voicing().s("piano")       | One item per bar; shorter blocks use eighth-note subdivisions                 |
| Chord style/range     | .struct(...), n(...).chord(...), .anchor("c4") | Rhythmic chords/arpeggios and voicing anchor                                  |
| Synth Grit/Wobble     | .fm(...), .vib(...).vibmod(0.3)                | Shown only for built-in oscillator instruments                                |
| Track volume          | .gain(...)                                     | 0–1.5; normal gain 1 is omitted                                               |
| Tempo                 | setcpm(BPM/4)                                  | One cycle = one 4/4 bar                                                       |
| Per-bar participation | .mask("<1 0 ...>")                             | Track plays/sits out bars of a section                                        |
| Sections in order     | arrange([bars, section], ...)                  | Song loops; a repeated section references the same definition                 |
| Mute/Solo             | Filter layers before generation                | Muted tracks omitted; if any Solo is active, only soloed, unmuted tracks play |

Notes are stored as actual pitches: changing key/scale/octave changes the visible piano-roll range, not stored music. Off-screen notes are reported and still play. Switching instrument mode preserves the other mode's pattern. Held notes/chords crossing a bar are retriggered at the next bar boundary, as in the baseline generator.

Keys, mallets, strings and winds use the existing sample catalog; synth bass/lead/soft/pure tone are labelled oscillator sounds. The shipped drum inventory and external sample mappings come from the baseline. This revision did not audition every sample or verify that all remote URLs remain available.

The JSON envelope contains format, version, savedAt and a validated Project. Code is derived again after loading; arbitrary JavaScript is never imported or evaluated. Unknown fields are discarded; unsupported versions, out-of-range values, oversized lists, duplicate ids, invalid patterns and dangling references are rejected before replacement. A failed atomic localStorage write preserves the prior draft and current edits. Corrupt saved data is not automatically overwritten. Saving remains distinct from exporting a file.

## Source map

| Path                            | Responsibility                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| src/model/                      | Catalogs, types, project/song transformations, code generation, validation, starter composition |
| src/controller/                 | Project/history/draft lifecycle, audio scheduling adapter, previews and downloads               |
| src/components/                 | Existing musical editors plus file actions, guide, confirmations and polished layout            |
| tests/model/, tests/components/ | Vitest, React Testing Library and the real Strudel mini-notation parser                         |
| tests/native/                   | Node-only model, mocked adapter and contrast-token checks                                       |
| tests/e2e/                      | Playwright workspace, files, keyboard/focus and mobile audio-context tests                      |
| tests/manual/                   | Listening, sample audition, cross-browser and beginner evaluation procedures                    |
| .github/workflows/ci.yml        | Lint, format, types, unit, browser tests, Pages build and existing deployment workflow          |

## Evolution and limits

Professor feedback directed the team to concentrate on music composition. Authentication, community publishing, creator profiles and folder/library management were removed from final scope; obsolete placeholders were removed from the tests. The original graded specification was not edited. The early plan for bidirectional code editing and video lessons was replaced by reliable one-way code generation and an actionable, dismissible guide.

No MP3/audio export, master gain control, custom sample uploads, arbitrary code editing or cloud synchronization is provided. Existing synth FM/vibrato controls are retained; additional reverb/filter/delay controls were not added without full engine verification. Undo groups individual state edits, so a drag can create several history steps. History is not restored after reload. One draft per origin has no cross-tab conflict resolution. Screen-reader usability and all rendered contrast combinations require the documented manual review.

Strudel is the underlying music engine: [strudel.cc](https://strudel.cc). API references consulted during this revision: [samples](https://strudel.cc/learn/samples/), [synths](https://strudel.cc/learn/synths/), [tonal functions](https://strudel.cc/learn/tonal/) and [reference](https://strudel.cc/reference/). Dependency and sample licenses remain those of their upstream projects; no team ownership of those assets is implied.

## Final refinements and dependency status

GUI-R01-R15 add thin themed scrollbars, readable beat/step labels, aligned Drum type and Sample columns, keyboard/hover Sample help, Single sound vs not-in-kit states, measured overflow corrections, a full lavender code-strip button, larger track options, readable participation instructions and a live track count. Redundant Workspace navigation and the fixed 4/4 display are removed. Musical timing remains four beats per bar. Song playback adds actual audio seeking, a draggable/keyboard seek range, section/bar navigation, current/total one-pass duration and Start. Tracks follow the playing section by default; Follow playback or selecting an editing section lets you inspect another section. Stop retains the cursor; changing song/section-loop scope resets it.

Current verification passed 236 unit/component tests, 29 native tests and 55 Chromium tests. See the current report for build/install details and limits; prior reports describe earlier builds.

**Dependency vulnerabilities remain unresolved.** Live audits failed on registry DNS. Cached-advisory/lockfile analysis plus primary upstream sources identify development-tool findings in cross-spawn, tinypool/Vitest, @vitest/mocker and nested minimatch. No dependency or lockfile change was made without installation/test evidence. See [docs/DEPENDENCY_SECURITY.md](docs/DEPENDENCY_SECURITY.md) for findings, exposure and follow-up commands.

Official course documentation, technical design notes and useful verification evidence remain in the application. Conversation-transfer handoff documents are supplied separately. Final manual acceptance is in [tests/manual/GUI_REFINEMENT.md](tests/manual/GUI_REFINEMENT.md), supplementing the complete 73-check regression.
