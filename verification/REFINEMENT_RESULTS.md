# GUI refinement verification results

Date: December 8, 2026. This report describes the final R01–R15 implementation. Older final-project/redesign reports and logs are historical; their results are not substituted for this run.

## Executed checks

| Check                                                             | Result                                               | Evidence                                                                                          |
| ----------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ESLint                                                            | Pass, zero errors/warnings                           | refinement-lint.txt                                                                               |
| Prettier                                                          | Pass                                                 | refinement-format.txt                                                                             |
| TypeScript                                                        | Pass                                                 | refinement-types.txt                                                                              |
| Vitest / Testing Library                                          | 236 passed, 10 files                                 | refinement-unit.txt                                                                               |
| Native Node / pure model / adapter / contrast                     | 29 passed                                            | refinement-native.txt                                                                             |
| Full Chromium suite                                               | 55 passed                                            | refinement-browser.txt                                                                            |
| Transport evidence rerun after saving the positive output probe   | 5 passed                                             | refinement-transport-browser.txt                                                                  |
| Normal root production build                                      | Pass                                                 | refinement-build.txt                                                                              |
| /strudel-sous/ subpath build                                      | Pass                                                 | refinement-subpath-build.txt                                                                      |
| Root and subpath built-file Chromium smoke                        | Pass; no page errors                                 | refinement-production.txt, refinement-subpath-production.txt                                      |
| Fresh source-only cached npm ci                                   | 343 packages installed; no copied node_modules       | refinement-clean-copy.txt, refinement-clean-install.txt                                           |
| Fresh normal build, lint, types, native, unit                     | Pass; 29 native and 236 unit/component tests         | refinement-clean-build.txt, refinement-clean-checks.txt                                           |
| Actual before/after production captures                           | Eight current PNGs captured                          | refinement-before-capture.txt, refinement-after-capture.txt; ../docs/screenshots/refinement-*.png |
| Model/schema/catalog/project controller/package/lock preservation | All checked files identical to supplied source       | refinement-preservation.json                                                                      |
| Live full and production-only npm audit                           | Blocked: registry DNS ENOTFOUND; findings unresolved | refinement-audit-initial*, refinement-audit-production*, ../docs/DEPENDENCY_SECURITY.md           |

The environment was Windows, Node 24.21.0, npm 11.19.0 and headless Chromium 159.0.8154.6. No Firefox, WebKit, real mobile hardware, screen reader or audio speaker listening was verified. No new human usability study or final 73-check manual regression was performed.

## Input and preserved work

The complete refinement README was read. The source input was C:/Users/mateo/Downloads/Strudel_SOUS_GUI.zip: 47,221,669 bytes, SHA256 9b45532d64a203c89804585b44d150c2efb13fa7b34f3f5664b3320d604dc913. The archive contained installed dependencies/build outputs; 142 non-generated source/evidence files (including its old hash manifest) were extracted and inspected. The original archive and baseline were preserved separately. Those source files matched the prior delivered redesign.

R01–R13 were implemented first; R14 and the approved Follow playback toggle were added to the same delivery. Baseline tests remain, with two navigation assertions updated for intentionally removed Workspace navigation and the initial Play contract updated to include offset zero. New tests extend the retained suite. No musical requirement or original model field was removed.

The entire model, schema, catalog, generator, useProject, preview/download helpers, InstrumentEditor, ChordTimeline, NotesView, Editor/EditorParts, package.json, lockfile and CI workflow remain byte-identical. R14 deliberately changes usePlayback/strudelEngine and adds pure transport/pattern helpers. Full path lists are in refinement-file-changes.json; its inventory excludes the self hash manifest.

## Real audio-seek evidence

Two Chromium cases execute the real installed Strudel engine. Component/UI contract stubs are used only in the separately named contract suites. The transport audio cases:

- generate actual note/chord programs and decode a deterministic local synthetic drum WAV through the real sample pipeline;
- start at cycle 1.5, observe the second-bar C5 (about 523.251 Hz) and low C3 (130.813 Hz), with simultaneous onsets and the held notes' remaining approximately 1.02 seconds including release;
- observe the local drum sample at the same onset, a nonzero output analyser reading, and silence from disconnected old output after seeking;
- seek to zero and observe first-bar C4 (about 261.626 Hz), distinguishing real audio changes from merely moving a cursor;
- verify G-major chord pitch classes at the selected second bar, rapid seeking on one AudioContext, no late events after Stop, and a roughly 0.125-cycle half-second advance at 60 BPM;
- compare the compensated adapter cursor against actual scheduled onset time and exercise a reused occurrence.

Measurements are in refinement-real-audio-seek.json and refinement-real-chord-seek.json. Positive analyser output is saved under audible. Silent zero-gain timer connections used by Superdough are excluded from the audible destination-root count. These checks establish scheduled audio and signal, not sound heard by a human or production sample-host availability.

Seeking shifts the full evaluated arrangement, evaluates with autostart=false, serializes latest-request operations and restarts the existing scheduler. It disconnects old output/tails rather than permitting them to overlap. Held sounds re-attack once with remaining musical duration. This is not seamless waveform scrubbing, preservation of prior envelope/effects state, or a sample-frame audio editor. Short scheduling gaps are expected; see ../docs/PLAYBACK_TRANSPORT.md.

## Browser, layout and accessibility evidence

The full browser run includes existing editor/file/clipboard/history/loading tests, light/dark accessible names, keyboard toggling, dialog focus/Tab/Escape/return focus, code collapse, menu actions/target sizes, responsive layout, mobile-emulated AudioContext ownership and interruption recovery. New range tests use actual native keyboard and mouse dragging. A 128-position, 4096-bar song is checked at 400px and 640px widths. Existing CSS 125%/150% scaling tests remain; none are claimed as native browser zoom.

At 1440px, the baseline drum scroller had client width 748px and scroll width 749px. The final scroller is 748/748; the section lane has equal client/scroll height 54px. Narrow/long-content tests require and exercise genuine horizontal overflow. These measurements correct content geometry rather than hiding necessary scrolling.

Actual production screenshots were inspected in dark/light desktop and phone views. The paired current captures are refinement-before/after-desktop.png (1440×1100 viewport, full page), light.png, collapsed.png (900×1000), and phone.png (400×900). Earlier eight redesign captures are also retained. No images were fabricated or generated as UI mockups.

## Installation, build and hosting limits

The clean directory was refinement/clean-final-20261208 and contained only source/evidence, without dependencies or builds. The first offline attempt used an older incomplete cache and failed ENOTCACHED; refinement-clean-install-cache-miss.txt preserves that setup failure. Retrying with the complete integrity-checked cache installed the exact lockfile. The normal npm run build then passed without a source or build-script workaround, as did fresh lint/types/unit/native checks.

Reproduction of the successful cached installation in this environment:

```powershell
npm ci --offline --cache '../../.work-tools/npm-offline-parent' --no-audit --fund=false
npm run build
npm run lint
npm run typecheck
npm run test:pure
npm test
```

The private cache path is an environment-specific verification aid, not shipped or required for normal setup. On a connected machine follow ../Instructions.md and run npm ci normally. Downloading a fresh dependency set from the registry remains unverified here. Both current audit endpoints failed on DNS; the earlier same-lockfile online install failure is retained in redesign-clean-install-online.txt.

npm reported deprecated whatwg-encoding and unsupported eslint 9.39.5, plus an esbuild install-script policy notice under npm 11.19.0. The installed platform binary successfully built the app. Vite warns that its lazy Strudel chunk is about 659 kB (218 kB gzip), above 500 kB; it is a warning, not a build failure. No untested dependency migration or bundle restructuring was introduced.

Managed localhost/browser socket access was unavailable. Browser tests used OFFLINE_BROWSER=1 with actual Vite middleware fulfilled into Chromium at a test HTTPS origin. Production checks served actual built root/subpath files via interception. Normal localhost dev/preview HTTP serving, HMR sockets, deployment hosting and GitHub Actions execution still need normal-environment verification. No repository push or deployment occurred.

## Security findings remain open

Cached lockfile/advisory analysis and primary upstream sources identify affected development-tool paths involving cross-spawn, tinypool/Vitest, @vitest/mocker and nested minimatch. All matching lock entries are dev dependencies; that does not certify the production tree clean. The cached five-package grouping is consistent with the user's report, not a fresh live count.

Patched tarballs were unavailable and some fixes require coordinated major migrations. Package/lock files were retained to avoid an uninstalled, untested forced upgrade. See ../docs/DEPENDENCY_SECURITY.md for exposure, advisories, exact findings and online follow-up commands. Neither test success nor a DNS error resolves vulnerabilities.

## Manual acceptance and packaging

Final human results remain pending: ../tests/manual/GUI_REFINEMENT.md (13 visual checks), PLAYBACK_TRANSPORT.md (30 detailed R14/R15 checks), GUI_REGRESSION.md (73 retained checks), and MANUAL_TESTS.md (sample/network/device cases). Mateo's earlier 72 passes plus one tutorial clarity concern describe the baseline only. No claim of an Excellent grade or complete WCAG compliance is made.

The delivery ZIP includes the entire updated source, tests, official course documentation, technical notes, screenshots, useful logs and a regenerated FILES_SHA256.txt. It excludes node_modules, dist/dist-subpath, test reports/caches, Git internals, diagnostic debug.log and all conversation-transfer handoff/readme files. The separate refinement handoff is kept outside the application. Packaging checks validate required entries, forbidden names and every archive entry hash against the source; the external delivery receipt records ZIP size/hash/count.
