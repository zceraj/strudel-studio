# Dependency security review

Review date: December 8, 2026. **The reported vulnerabilities are not resolved by this GUI revision.**

## Evidence and limits

Mateo reported npm ci installing 343 packages and five vulnerabilities: one low, one moderate and three critical. Both npm audit --json and npm audit --omit=dev --json were executed here, but the registry advisory endpoint failed with DNS ENOTFOUND. Raw responses are in verification/refinement-audit-initial.json and refinement-audit-production.json, with stderr beside each. Neither result is a clean audit.

The review also inspected the unchanged package lock, installed dependency paths and relevant cached npm advisory records. Matching versions are recorded in verification/refinement-advisory-analysis.json; cached records have timestamps and are not presented as a new registry report. Primary GitHub advisories were reviewed on the date above.

The cached matches involve five unique package names and are consistent with the user's reported grouping, but that is an inference, not a reproduction of the current npm count. A package count is different from an advisory count.

## Affected installed packages

| Package/version      | Dependency path and exposure                                           | Findings and upstream fix information                                                                                                                                                     |
| -------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| cross-spawn 7.0.6    | Transitive development dependency of eslint 9.39.5                     | Windows command/argument injection advisories. GHSA-ghv9-86vm-4v8m is critical and fixes at 7.1.0; later related fixes require 7.1.1.                                                     |
| tinypool 1.1.1       | Transitive development dependency of vitest 3.2.7                      | Critical worker/run-options prototype-pollution gadgets; the two reviewed advisories require 2.1.1 and 2.1.2 respectively.                                                                |
| vitest 3.2.7         | Direct development dependency                                          | Cached npm metadata flags its vulnerable tinypool dependency as critical and its mocker dependency as moderate. This is inherited exposure, not an additional application runtime engine. |
| @vitest/mocker 3.2.7 | Transitive development dependency of Vitest                            | Moderate redirect/mock registration issues. Reviewed fixes are 4.1.11 for redirect traversal and 4.1.12 for manual mock code injection.                                                   |
| minimatch 11.0.9     | Nested under @typescript-eslint/typescript-estree 8.73.0 (development) | Low-severity shared matcher-cache poisoning; fixed at 11.0.10. The separate minimatch 3.1.5 instance is outside this advisory's range.                                                    |

Every matching lockfile entry is marked dev:true. Dependency-tree evidence is in verification/refinement-tool-dependencies.json and refinement-production-dependencies.json. These known findings concern the build/test toolchain rather than browser composition imports. **That does not certify production dependencies free of other vulnerabilities**: the live production-only audit was blocked too.

The cross-spawn issue requires Windows command execution with untrusted arguments through affected batch-command handling. The Tinypool issues require an upstream prototype-pollution primitive and particular option handling. These prerequisites limit exploitability but do not make vulnerable versions acceptable by definition.

The reviewed mocker advisories concern reachable development-server mock registration. This project does not configure the standalone mocker/interceptor plugin or Vitest browser mode; unit tests run in jsdom, while browser E2E uses Playwright. That is a source/configuration observation and reduces the specific documented attack surface; no exploitability audit or security guarantee is claimed.

The installed Vite 6.4.6 already includes the fix for GHSA-p4f5-76q4-ffq7. This is not a claim that every Vite advisory was exhaustively cleared.

## Decision

No untested package upgrade, forced fix, patched dependency source or lockfile edit was made. Patched package tarballs were not available in the local cache and the registry was unreachable. Some suggested fixes cross major-version boundaries: for example, Vitest 3.2.7 requires tinypool ^1.1.1, so overriding it to 2.x is not a verified compatible fix. Moving the Vitest/mocker family together requires a reviewed migration and full suite execution.

Safe minor updates for cross-spawn/minimatch can be evaluated when registry access is available. The toolchain issues remain open work; GUI test/build passes do not resolve them.

## Follow-up procedure

On a network-connected machine, retain the full outputs:

```sh
npm audit
npm audit --omit=dev
npm audit --json
npm audit --omit=dev --json
npm ls vitest tinypool @vitest/mocker cross-spawn minimatch --all
npm audit fix --dry-run
```

Review findings and the proposed dependency changes on a separate team branch. Check that each fixed version lies outside every relevant affected range. Prefer compatible updates; evaluate a coordinated supported Vitest/mocker migration and its Tinypool version instead of forcing one nested major override. Do not use npm audit fix --force blindly.

After a deliberate update, perform npm ci in a fresh directory, lint, format:check, typecheck, test:pure, all unit/component and browser tests, root/subpath production builds and manual listening. Run both audits again and record exact results. Keep development and test servers bound to localhost; serve a static build for publication.

## Primary sources

Reviewed December 8, 2026:

- https://github.com/advisories/GHSA-ghv9-86vm-4v8m
- https://github.com/advisories/GHSA-m6qr-m48x-3xhh
- https://github.com/advisories/GHSA-w3gc-668g-rf8f
- https://github.com/advisories/GHSA-5gmw-xhrv-c9v3
- https://github.com/advisories/GHSA-85c8-ppgw-ccpr
- https://github.com/advisories/GHSA-82fw-gwwq-j7x9
- https://github.com/advisories/GHSA-qxg6-89mg-rqv8
- https://github.com/advisories/GHSA-3924-r96c-gp9w
- https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7

Severity labels and patched ranges can change; the fresh npm/GitHub results should be checked before a dependency update or submission.
