> Historical baseline document (December 7, 2026). Superseded for this GUI redesign by the current official report, REFINEMENT_RESULTS.md. Retained for provenance.

# Verification results — 2026-12-07

## Environment and provenance

Windows, Node **24.21.0**, npm **11.19.0**; TypeScript **5.9.3**, Vite **6.4.6**, Vitest **3.2.7**, Prettier **3.10.1**, Playwright **1.65.1**. The supplied package-lock.json was retained without dependency-version changes. Existing CI targets Node 22; that OS/runtime combination was not run in this local session.

Input: Downloads/strudel-sous-main.zip, 159,757 bytes. SHA-256: **3b5cec6df302b1dd54464881128c38cea230b742ee74e66da696542b5dc2d08e**. A separate extracted implementation copy was used. The handoff identifies baseline snapshot eabb7a7481830b1a46b64853eaeaf5af1b476811; the archive comment is also recorded in FILE_CHANGES.md. No remote branch/permission/deployment state was verified or changed.

## Final results

| Command/check                                                        | Result                                                              | Evidence                                                                                         |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| npm run test:pure                                                    | PASS, 24/24, 0 failures/skips/todo                                  | native-tests.txt                                                                                 |
| npm test                                                             | PASS, 207/207 across 6 files, 0 skipped/todo                        | unit-tests.txt                                                                                   |
| npm run typecheck                                                    | PASS, exit 0                                                        | typecheck.txt                                                                                    |
| npm run lint                                                         | PASS, exit 0, no warnings                                           | lint.txt                                                                                         |
| npm run format:check                                                 | PASS using locked Prettier 3.10.1                                   | format-check.txt                                                                                 |
| npm run build                                                        | PASS, exit 0                                                        | build.txt                                                                                        |
| BASE_PATH=/strudel-sous/ npm run build                               | PASS, exit 0                                                        | build-base-path.txt                                                                              |
| npm run test:e2e                                                     | PASS, 29/29 (9.2 seconds), 0 skipped                                | browser-tests-external.txt; command run by Mateo in normal PowerShell, output read and inspected |
| TypeScript syntactic fallback before dependencies                    | PASS, 49 source/test files at that earlier stage                    | Superseded by full final typecheck                                                               |
| Fresh-directory automatic npm ci                                     | BLOCKED                                                             | clean-install.txt / clean-install-offline.txt                                                    |
| Manual npm ci in implementation directory                            | Completed, per Mateo; installed locked tools then directly verified | User confirmation; subsequent tests/typecheck/build                                              |
| Production preview through browser                                   | NOT VERIFIED                                                        | Managed localhost access was denied                                                              |
| Physical sound / complete catalog audition / Safari / new user study | NOT VERIFIED                                                        | Follow tests/manual/MANUAL_TESTS.md                                                              |

The production build reports a lazy Strudel chunk of about 659 kB before gzip (about 218 kB gzip), exceeding Vite's default advisory threshold. This is an upstream engine bundle loaded on demand. The build completed; the warning was not suppressed.

## Test meaning

The native suite executes the actual pure model and adapter cancellation/ordering logic, with fake Strudel and AudioContext objects for adapter cases. It also checks explicit light/dark text and essential cell-border token contrast.

Vitest executes the retained editor/model suites plus persistence, guide, history, import, save failure and unload-warning tests. The mini-notation tests use the installed real Strudel parser, with a constrained facade for full-program method calls. Component audio is mocked.

Chromium executed the real rendered UI, downloads/reimport, clipboard, pointer drag, keyboard/focus and responsive-layout checks. Two real-engine tests executed generated oscillator notes/held durations and chord voicings/arpeggios through @strudel/web. Three mobile-emulation checks exercised real engine context creation/resume. External sample manifests in real-engine/mobile tests were mocked empty, so these tests isolate engine/scheduler behavior from remote media and do not establish audible drum/piano samples.

## Failures found and corrected

- Initial typecheck identified an un-narrowed union property and invalid Testing Library query options; fixed without relaxing compiler settings.
- ESLint identified control-character regex handling and lifecycle/export warnings; fixed with explicit character validation, stable cleanup state and a separate help-preferences module.
- A persistence component test used the ambiguous status role shared by output elements. The draft status was given a meaningful accessible name and the test now selects that exact status.
- The first external browser attempt lacked the required Playwright Chromium revision; Mateo installed it.
- The next browser run passed 28/29. Clipboard content differed only by Windows-native CRLF normalization. The comparison now normalizes CRLF only and still compares every program character. The final rerun passed 29/29.

No tests were skipped, weakened to ignore an application failure, or reported as passing without a run. Removed account/community/library placeholder suites correspond to explicitly removed requirements.

## Environment blockers and limits

Managed network calls could not resolve GitHub/npm; offline dependency installation lacked needed cached packages, and partial folder operations sometimes returned Windows EPERM. A clean source copy was prepared and its npm ci attempted, but did not complete. Mateo's successful normal-terminal installation unlocked direct full verification of the actual implementation. A separate fully automated clean-directory installation is still an open check, rather than a passing claim.

Managed Node requests to localhost returned EACCES, a browser-surface attempt timed out, and a direct managed browser launch was restricted. Mateo therefore ran Playwright in his normal terminal and saved its real output; this report distinguishes that external execution from commands run directly by the agent.

No human listening, full rendered contrast audit, screen-reader session, physical mobile Safari testing, preview browsing, new beginner study, remote clone, CI run, repository access check, merge, push or deployment occurred. The existing workflow deploys on approved pushes to main; review it before integration.
