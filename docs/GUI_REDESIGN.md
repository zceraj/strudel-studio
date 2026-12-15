# Modern & Playful GUI decisions

## User needs and evidence

The source handoff reports 73 baseline manual checks: 72 passed, tutorial clarity needed improvement, no confirmed functional failure. This was user-reported evidence, not a new study run during implementation. The identified design issues were ambiguous step numbers and timing concepts, unclear section participation vs global Mute/Solo, unlabeled piano keys, crowded track actions, narrow code and an overly long instrument shelf.

The revision preserves a working composer and addresses these specific issues. No new participant findings, task-completion times or formal accessibility certification are claimed.

| Observation or requirement                                | Implemented response                                                                                       | Requirement |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------- |
| Editor pushed down by three header rows and tall controls | Compact two-row sticky chrome, shorter track rows, bounded track scroll                                    | GUI2, GUI9  |
| Long instrument list                                      | Search, useful no-results state, collapsible families and icons; all catalog entries retained              | GUI1        |
| Step 1/9 mistaken for arrangement bars                    | All 16 step numbers, separate four-beat labels, editing-bar status, real Kick-cell tutorial targets        | GUI3, GUI4  |
| Global mute confused with participation                   | Numbered per-section bar controls, stripes/solid legend, explicit whole-song Mute/Solo text                | GUI7        |
| Reuse/copy behavior unclear                               | Plain-language disclosure explaining shared definitions, copied masks and globally shared track patterns   | GUI7        |
| Piano labels incomplete                                   | Every pitch named; kbd letters vs click labels; plain recording help                                       | GUI6        |
| Synth values difficult to understand                      | Slider-backed dial visual, short descriptions and actual 0–8 half-step outputs                             | GUI5        |
| Code cramped                                              | Wider column, horizontal scroll, optional wrapping, read-only badge and retained selected-track highlights | GUI8        |
| Keyboard and narrow-screen needs                          | Focus return, native controls, accessible disclosures, contained scrolling and phone code stacking         | GUI2, GUI9  |

## Visual system

Dark purple studio surfaces and lavender action accents retain the spiral identity. Family colors are warm amber drums, green keys, pink synths, coral strings, blue winds and turquoise mallets. Light-system colors use darker family accents to retain contrast. Shared tokens are in src/index.css; native contrast tests measure explicit foreground/background and cell-boundary pairs. Mixed backgrounds, native widgets and assistive technologies still require manual review.

Tactile drum cells use a raised edge, hit dot and a playing outline. Participation uses a pattern and explicit pressed/accessible state. Selected tracks retain a colored boundary and aria-current. Focus is a separate visible ring. SVG icons are local, decorative and hidden from accessibility APIs; native control names carry meaning.

No external font, icon package, animation library, backend or new dependency was added. Typography uses locally installed system fonts. Motion respects reduced-motion preferences; default interactions avoid decorative looping animation.

## Preserved contracts

All 17 model/controller files and package-lock.json were compared byte-for-byte to the preserved baseline and are unchanged; see verification/redesign-preservation.json. Existing JSON version 1, local draft key, note/loop timing, Strudel code generation, audio initialization, cancellation, history and effects mappings remain intact.

The synth dial is only a visual treatment over the existing native range. It is not rotary-drag input, a percentage, a new effect or a new sound engine. Global Mute/Solo are not section controls. Copying a section does not copy track notes into section-specific patterns; patterns were already shared. The interface now states these constraints.

## Architecture and state

The baseline MVC-inspired React architecture and useProject/usePlayback boundaries are retained. Search/collapse, popup visibility, wrapping and tutorial progress are local UI state. Project/history owns composition data only. Code and audio still derive from the same generated lines.

See ARCHITECTURE.md for the main data/state diagrams and the new view-layer boundary notes. ActionMenu uses a portal to prevent clipping, focus management and native button groups rather than incomplete menu roles. TrackActions separates rename state from popup state. The guide never inserts a demonstration-only grid: it marks the real editable buttons.

## Screenshots and interpretation

docs/screenshots contains drums-before/chords-before at 1440×1000 and corresponding redesign screenshots, plus synth, guide, light and phone views. They are actual production-browser renders, not mockups. Capture uses local built files via Playwright request interception and empty remote sample manifests. Screenshots prove appearance at those dimensions; they do not prove audible sound or native device behavior.

## Deliberate scope

The instructor's composition focus is retained. No accounts, community, library, master gain, custom samples, new effects, free-form code editing or audio-file export was added. The original graded requirements were not rewritten. Original F/D/I/C/N mapping and per-ID scope changes remain in Testing.md/Changelog.md, extended with GUI1–GUI9.

The highest remaining risks are external sample availability, actual audio hardware, browser-engine differences, native zoom/assistive technology and final beginner comprehension. The manual checklist gives explicit procedures instead of claiming these were verified.

## Targeted refinement update

Subsequent GUI-R01-R15 decisions and current acceptance criteria are in [GUI_REFINEMENT.md](GUI_REFINEMENT.md). Current tests/security findings are in ../verification/REFINEMENT_RESULTS.md and DEPENDENCY_SECURITY.md. Clear is now in the transport, and redundant Workspace navigation is removed. The model/schema and approved design direction are retained. R14 adds real musical seeking and R15 adds playback following; see PLAYBACK_TRANSPORT.md.
