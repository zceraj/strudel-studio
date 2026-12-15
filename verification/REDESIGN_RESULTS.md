> Historical redesign evidence. The 215/24/38 results below describe the previous build; current refinement execution is recorded in REFINEMENT_RESULTS.md.

# GUI redesign verification — December 8, 2026

## Executed evidence

This report supersedes the historical December 7 final-project report. Final raw logs are included beside this file. The original user-reported 73 manual checks (72 passes, tutorial clarity needs improvement) are baseline evidence only; the redesigned GUI needs its own human review.

| Check                                  | Result                                            | Evidence                          |
| -------------------------------------- | ------------------------------------------------- | --------------------------------- |
| TypeScript                             | Passed                                            | redesign-types.txt                |
| ESLint                                 | Passed                                            | redesign-lint.txt                 |
| Prettier locked version                | Passed                                            | redesign-format.txt               |
| Vitest model/components/parser         | 215 passed, 7 files                               | redesign-unit.txt                 |
| Native model/adapter/contrast          | 24 passed                                         | redesign-native.txt               |
| Chromium E2E                           | 38 passed                                         | redesign-browser.txt              |
| Root production build                  | Passed                                            | redesign-build.txt                |
| /strudel-sous/ production build        | Passed                                            | redesign-subpath-build.txt        |
| Production browser bootstrap           | Root and subpath checked separately               | redesign-production.txt           |
| Fresh cached npm ci                    | 343 packages installed in a source-only directory | redesign-clean-verification.txt   |
| Fresh-directory build/unit/native      | Passed; 215 + 24 tests                            | redesign-clean-verification.txt   |
| Registry-backed clean npm ci           | Blocked: registry.npmjs.org DNS ENOTFOUND         | redesign-clean-install-online.txt |
| Model/controller/lockfile preservation | 17 files and lockfile unchanged                   | redesign-preservation.json        |
| Before/after screenshots               | Actual production renders                         | ../docs/screenshots/              |

Environment: Windows, Node 24.21.0, npm 11.19.0, TypeScript 5.9.3, Vite 6.4.6, Vitest 3.2.7, Playwright 1.65.1, Chromium 159.0.8154.6, Prettier 3.10.1. Versions are verification versions, not a claim that all are minimum supported versions.

## Commands

Normal repository commands were used for lint, formatting, types, native/unit tests and builds:

```sh
npm run lint
npm run format:check
npm run typecheck
npm run test:pure
npm test -- --reporter=verbose
npm run build
```

The E2E run used OFFLINE_BROWSER=1 because this managed host denies localhost sockets. The test fixture feeds actual Vite middleware responses to Chromium request interception at https://sous.test. Installed Chromium was selected through PLAYWRIGHT_BROWSERS_PATH in this host. Normal CI runs without OFFLINE_BROWSER and starts the normal localhost Vite server.

The 29 baseline browser tests were retained, adapted to new menus/categories, and joined by 9 redesign cases. UI-contract tests stub only the Strudel adapter. Two real-engine tests execute oscillator notes/durations and chord voicings/arpeggios. Three mobile-emulated tests check gesture-created/shared audio context and resuming suspension. External sample manifests are empty fixtures in real-engine tests. This is actual browser/engine execution, not listening or catalog audition.

Responsive cases inspect 400/768/1024/1440 px layouts, reachable transport/save controls, intentional inner-grid scrolling and document overflow. Scaling cases use CSS zoom 1.25/1.5. Actual browser zoom is still a manual check. Native contrast tests measure defined token pairs, not a complete rendered-page accessibility audit. Named-control keyboard, popup dismissal, dialog focus and deletion focus are tested.

The production smoke script and screenshot script fulfill real built files without HTTP sockets. This confirms built asset/module loading at root and subpath, but does not verify a real HTTP host, preview server or published GitHub Pages site.

## Clean installation details

A normal npm ci was attempted from a fresh directory without existing node_modules. It failed because npm registry DNS was unavailable. The first offline attempt used an incorrectly structured cache and failed with ENOTCACHED; the cache layout was corrected. A separate verification attempt initially hit a denied workspace directory and was stopped; the guarded final procedure used a new source-only folder in the allowed project workspace.

The successful fresh-directory command was:

```sh
npm ci --offline --no-audit --no-fund --cache <prepared-cache-directory>
```

The prepared cache was populated from existing npm package tarballs, checked against the unchanged lockfile's SHA-512 integrities. No installed node_modules was copied into this directory. All 343 packages were installed by npm, after which npm run build, npm test and npm run test:pure passed. This verifies dependency resolution and build/test behavior from source with cached packages; it does not verify downloading them from today's registry or a vulnerability audit.

The host warned that esbuild's lifecycle script was not approved. Its optional platform binary was nevertheless installed and the real Vite builds succeeded. Deprecation warnings for whatwg-encoding/eslint are retained in logs. No dependency update was made solely to suppress these messages.

## Results interpretation and limitations

- The baseline source copy remains preserved separately; all implementation is in the redesigned project.
- No functional failure was confirmed by final automated runs. This does not certify every sample or browser.
- No physical audio listening, full instrument/bank audition, remote sample outage recovery or network timing was completed here. Some lazy sample errors can be internal to Strudel; the adapter cannot promise to expose every failed audio URL.
- No real iOS Safari/Android device, Firefox/WebKit, screen reader, full WCAG audit or native browser zoom test was performed.
- The in-process Vite adapter may emit development HMR WebSocket warnings because there is no socket server. HMR is outside this test mode; application, model and audio contracts are unchanged.
- The large lazy Strudel chunk warning remains (about 659 kB uncompressed). Strudel is already lazy-loaded on musical interaction; it was not split speculatively.
- No new human usability session was conducted. Tutorial text/targets address the observed ambiguity, but the final beginner comprehension check is pending.
- No Git push, main-branch integration, hosted release or grading outcome is claimed.

Use ../tests/manual/GUI_REGRESSION.md for the complete 73-check procedure and ../tests/manual/MANUAL_TESTS.md for sample/network/storage/device details. Preserve new results by build/hash.
