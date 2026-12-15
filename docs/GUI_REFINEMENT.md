# Final GUI refinement

## Scope and acceptance

This is a targeted refinement of the approved Modern & Playful composer. The supplied archive was preserved separately. Its 142 non-generated source/evidence files matched the previously reviewed redesign byte-for-byte; it also included installed dependencies, which are not part of the final source package.

All GUI-R01-R15 behaviors are implemented. The original architecture, composition schema, model, catalog, editor semantics and code generation are retained. R14 necessarily extends the playback controller and adapter; R15 adds ephemeral view state. No dependency or unrelated feature was added.

| ID      | Original                                                      | Revised                                                                                              | Reason                                                 | Verification                                                      |
| ------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------- |
| GUI-R01 | Browser-default/mixed scrollbar treatments                    | Thin theme-colored scrollbars; native mouse, touch and keyboard scrolling retained                   | Reduce visual noise without removing access            | Both-theme browser checks; manual native widgets                  |
| GUI-R02 | Small, muted beat and step labels                             | Larger high-contrast Beat 1–4 and 1–16 labels                                                        | Make timing readable                                   | Both-theme browser font/count checks                              |
| GUI-R03 | Unlabeled drum selector column                                | Visible Drum type heading aligned to its dropdowns                                                   | Explain the row's instrument choice                    | Component/browser headings and alignment                          |
| GUI-R04 | Unlabeled variation steppers                                  | Sample heading with focus/hover/tap help and Escape dismissal                                        | Explain variations without implying timing changes     | Component preview/code and browser tooltip checks                 |
| GUI-R05 | Blank space for one-variation drums                           | Single sound for count=1; not in kit for count=0; existing stepper for count>1                       | Distinguish availability correctly                     | Component/browser checks across real kit inventories              |
| GUI-R06 | One-pixel drum overflow; vertical section-lane spill possible | Correct remove-control column; contain lane focus/playhead; retain genuine horizontal scroll         | Remove phantom scrollbars by correcting layout         | Exact desktop geometry and narrow/long-content reachability tests |
| GUI-R07 | Small collapsed code affordance                               | Lavender full-label native button with hover/pressed/focus states                                    | Make showing code discoverable and reachable           | Browser activation/Escape/focus and contrast-token tests          |
| GUI-R08 | Redundant Workspace link                                      | Removed; branding and skip link retained                                                             | One workspace needs no duplicate navigation            | Updated baseline assertions plus browser absence check            |
| GUI-R09 | Clear hidden in Project                                       | Outlined Clear after Undo/Redo in transport; confirmation and history retained                       | Make reset findable with safe recovery                 | Component/browser cancel, focus, confirmed clear and Undo/Redo    |
| GUI-R10 | Fixed 4/4 plus small count                                    | Derived total track count with singular/plural status; no fixed meter display                        | Keep useful changing information                       | Component/browser add/duplicate/delete/files/history counts       |
| GUI-R11 | Small three-dot target                                        | Lavender-tinted rounded target at least 44px, stronger icon and Track options tooltip                | Make options discoverable without overtaking Play      | Browser target/menu tests across six sound families               |
| GUI-R12 | Small/hidable instructions                                    | 13px-class instructions, right aligned and emphasized on wide screens; visible stacked mobile layout | Use panel space and preserve context                   | Four-width browser visibility/font checks                         |
| GUI-R13 | Small participation legend                                    | 14px-class labels, larger solid/striped indicators and clear spacing                                 | Explain participation distinctly from global Mute/Solo | Component semantics and four-width browser checks                 |

## Layout and interaction decisions

The drum grid now separates type and variation into real columns. The remove action also has a column large enough for its actual button width. Before refinement, the outer desktop scroller measured 748px client width and 749px scroll width; afterward both are 748px. This is a corrected content-width defect, not a hidden scrollbar. The grid retains a real horizontal range on narrow screens.

The section lane reserves focus space and contains its playhead vertically. It only scrolls horizontally when section content exceeds the visible lane. Keyboard focus can reveal the last section. Its measured desktop vertical range is zero before and during playback. Screenshots and raw geometry are in verification/refinement-before-geometry.json and refinement-after-geometry.json.

Sample counts still come from kitCount and the shipped drum inventory. One sample is labeled Single sound, zero remains not in kit, and multiple samples keep the existing one-based selector and preview. No claim is made that remote sample files are always reachable. The explanation is available on hover, focus and activation, stays readable while hovered, and Escape dismisses it without taking focus.

Clear is controlled by PlaybackControls using App's existing clear callback. Cancel returns to the initiating Clear button; confirming reset focuses Undo because Clear is then disabled. A polite status announces clearing and recovery. Import/export/example continue to use Project.

The code strip uses the same light lavender in both themes with measured dark text contrast. Its entire label and icon form one native button, retaining medium-screen vertical orientation and switching to horizontal on phones. Track menus keep their original portal, accessible names and keyboard interaction, with larger tinted triggers.

## Preserved contracts and technical evidence

The model, catalog, persistence, preview/download helpers, project controller and package lock are unchanged; see verification/refinement-preservation.json. Only the playback controller/adapter are extended for R14, with new pure transport/pattern helpers. Track count is computed from project.tracks.length, including imports and history, rather than duplicated state. No new persisted state was introduced.

See ARCHITECTURE.md for composition/state diagrams, ../Testing.md for original F/D/I/C/N plus GUI traceability, DEPENDENCY_SECURITY.md for unresolved dependency findings, and ../verification/REFINEMENT_RESULTS.md for executed results. All human manual checks remain pending for this build.

Actual current before/after screenshots use the same Pocket pastry composition and viewport/theme pairs: refinement-before/after-desktop, light, collapsed and phone in screenshots/. Older screenshots remain as historical redesign evidence. These are production renders, not mockups or proof of audible output.

## Packaging

The application contains official course documentation, technical notes, tests and useful verification logs. Conversation-transfer documents belong outside the application and are excluded from the ZIP. Dependencies, generated builds, test reports/caches and Git internals are also excluded. Final archive contents and entry hashes are verified separately.

## GUI-R14 and GUI-R15: musical transport

| ID      | Original                                                 | Revised                                                                                                                                                  | Reason                                                                             | Verification                                                                                                                                                                             |
| ------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GUI-R14 | Play always began at zero; no navigation or time display | Dedicated pointer/keyboard seek range, section occurrence and exact bar navigation, Start, one-pass time/duration, active seeking and section-loop scope | Let users test transitions and later parts without replaying the whole composition | Pure Strudel pattern queries, adapter race tests, component tests, native pointer/keyboard tests, 4096-bar responsive case, real generated oscillator/chord and decoded local drum audio |
| GUI-R15 | Tracks stayed on the manually selected section           | Default-on Follow playback, visible Following/Editing context, manual section selection pauses following, toggle resumes it                              | Keep participation and playheads meaningful while permitting inspection elsewhere  | Component/browser tests across section boundaries and reused occurrences; no extra code evaluation/history changes on following                                                          |

PlaybackTimeline is a dedicated transport region inside SongBar. Section cards still select editing context, and numbered track bars still edit participation. The slider thumb is a large rectangular handle with focus, hover and dragging cues. Native range semantics, a textual value, exact bar entry and occurrence labels avoid making dense long songs dependent on pointer precision. One 4096-bar/128-position composition was exercised at 400px and 640px widths.

App separates the manually selected occurrence, pinned section-loop occurrence and following view. Following does not generate a different program or write project data. The pinned loop remains stable while another section is inspected; Whole song gives a direct way out. Stop freezes the current view and retains the absolute scheduler phase for resumption, including after repeated passes. Time display wraps within the current song/section pass.

See PLAYBACK_TRANSPORT.md for the installed-engine investigation, cancellation protocol, held-event behavior and verified limits. Human listening and cross-browser checks remain required.
