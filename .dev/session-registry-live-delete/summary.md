# Closing summary — Live archived-session deletion through WorkspaceRegistry

- Run: `.dev/session-registry-live-delete/`
- Mode: native — no project documents or project gates
- Repository: `C:\Users\keyangli\Desktop\dsh-archive-cleaner`, branch `main`
- Closed: 2026-12-21 (Asia/Shanghai)
- Independent verifier baseline: `e1153b7c9a88d8b20f5626fafd682663b794259e`
- Closing-run git-sync pre baseline: `d8df6420a9f8571226777d8d02cf0df964976fd6`
- Target baseline: installed DSH `0.3.0-rc.4` and plugin `0.2.4` — `(derived — prompt silent; conservative assumption)`
- Closing test run: `npm test` exit `0`, 19/19 pass.

## Status

complete

## Delivered work

- **t1 — environment baseline:** recorded Node `v24.22.0` / npm `11.19.1` / git `2.55.0.windows.5`, installed DSH `0.3.0-rc.4`, the `npm test` command and baseline, and read-only installed-source paths in `env.md`; no live profile or install change.
- **t2 — core host fix and tests:** `index.js` now lists from and mutates through live `ctx.workspaceRegistry` APIs (`unarchiveSession`, `unpinSession`, the owning workspace's `detachSession`) instead of writing `storages/workspace.json` or `storages/session_projcache.json`; successful cleaned ids emit `api-session/removed` on the host so the client session list drops the row immediately. The test suite adds an in-memory fake registry and covers live listing, mutations, notification, and skipped/failed ids; `test/` grows from 14 to 19 tests, all passing.
- **t3 — documentation:** `README.md` (Chinese and English) documents live-registry cleanup, no `workspace.json` read/write, `session_projcache.json` display-metadata-only use, and immediate current-sidebar removal with no DSH restart; the obsolete restart-only limitation and stale direct-`workspace.json` limitation were removed. `CHANGELOG.md` has an `Unreleased` `Fix:`/`Test:` entry with no version or release metadata.
- **t4 — independent verification:** read-only verifier re-ran the suite (19/19, exit 0), inspected `index.js`, tests, and installed DSH `0.3.0-rc.4` asar sources, and recorded all six criteria PASS, project gates none, in `reports/t4-verification.md`.
- **t5 — closing:** ran the full suite once in the closing epoch (19/19, exit 0; `reports/t5-test.md`) and wrote this summary.

## Criteria

All six acceptance criteria PASS, with independent verifier evidence in
`.dev/session-registry-live-delete/reports/t4-verification.md`.

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | `npm test` exits 0 | PASS | Closing run exit `0`, `tests 19` / `pass 19` / `fail 0` (`reports/t5-test.md`); verifier re-run 19/19 exit 0 (`reports/t4-verification.md` §1). |
| 2 | `index.js` no longer writes `storages/workspace.json` or `storages/session_projcache.json`; fake-registry tests assert `unarchiveSession(id)`, `unpinSession(id)`, and owning workspace `detachSession(id)` for each eligible cleaned id and not for skipped ids | PASS | Verifier inspection of `index.js` (only `restore-map.json` written) and tests (`reports/t4-verification.md` §2); developer evidence `reports/t2-registry.md`. |
| 3 | Tests mutate the fake registry in memory, call `listArchivedSessions`, and assert the result follows it without any JSON rewrite | PASS | `listing follows the live registry archive set, pins, and workspace membership` and subsequent cleanup re-list (`reports/t4-verification.md` §3); developer evidence `reports/t2-registry.md`, `reports/t2-tests.md`. |
| 4 | Each successfully cleaned id triggers the host notification consumed by the client session list, skipped/unarchived/failed ids do not, and installed DSH source confirms the row drops without a DSH restart | PASS | Unit and route-level emission tests plus installed DSH `0.3.0-rc.4` source trace `api-session/removed` → `handleSessionRemoved` → sidebar rows (`reports/t4-verification.md` §4); developer evidence `reports/t2-notify.md`. Per the recorded assumption, no live GUI smoke test was performed; unit tests plus installed-DSH source/contract confirmation are the accepted evidence, and immediate sidebar removal without restart follows the narrowest supported host/client path — `(derived — prompt silent; conservative assumption)`. |
| 5 | Quarantine, purge, `restore-map.json`, invalid id, path-traversal, empty-selection, and empty-archive-set tests remain and pass | PASS | Verifier citations of the retained tests and 19/19 pass (`reports/t4-verification.md` §5); closing run 19/19 (`reports/t5-test.md`). |
| 6 | README no longer claims a DSH restart is required to remove runtime-cleaned sessions, and CHANGELOG has a fix entry | PASS | Verifier inspection of `README.md` and `CHANGELOG.md` (`reports/t4-verification.md` §6); developer evidence `reports/t3-docs.md`. |

## Project gates

none

## Failed / unverified

none

## Token totals

| Task | Tier | Tokens |
|---|---|---|
| t1 | standard | 1,065,926 |
| t2 | complex | 7,482,686 |
| t3 | standard | 394,380 |
| t4 | complex | 2,023,086 |
| t5 | complex | 212,655 (measured during closing; final measured value is in the t5 report) |

- t1–t4 subtotal: 10,966,078.
- Run total through t5 measurement: 11,178,733.
- All per-task tiers remained within their ceilings (standard 5,000,000; complex 10,000,000).

## Git gate

The closing epoch's gate result is recorded in the t5 report message.
