# Environment baseline — t1

Recorded 2026-12-21 (Asia/Shanghai) from the repository root
`C:\Users\keyangli\Desktop\dsh-archive-cleaner` for the run
`.dev/session-registry-live-delete/`. No live profile, install, or
configuration was modified.

## Toolchain

- Node.js: `v24.22.0` (`node --version`; satisfies `engines.node >=22`).
- npm: `11.19.1` (`npm --version`).
- Git: `2.55.0.windows.5` (`git --version`).
- Installed DSH application runtime (`resources\runtime\versions.json`):
  Node `24.22.3`, pnpm `11.28.5`.

## Repository under test

- Package: `dsh-archive-cleaner` version `0.2.4`, `type: module`
  (`package.json`), `engines.dsh: ^0.3.0-rc.4`.
- Test script: `npm test` → `node --test "test/*.test.mjs"`.
- Installed profile copy of the plugin:
  `C:\Users\keyangli\.dsh\profiles\desktop\node_modules\dsh-archive-cleaner`
  reports version `0.2.4` (pnpm hard-linked files). It was inspected
  read-only and not changed.

## Test command baseline

- Command: `npm test` run from the repository root.
- Result: exit code `0`; `tests 14`, `pass 14`, `fail 0`, `skipped 0`,
  `duration_ms 276.0963`.
- Evidence: `.dev/session-registry-live-delete/reports/t1-env-test.md`
  (full captured output and exit code).

## Token-measurement wrapper

- Command:

  ```powershell
  pwsh -NoProfile -ExecutionPolicy Bypass -File "C:\Users\keyangli\.dsh\profiles\desktop\node_modules\dsh-subagent-plugin\assets\dispatch-dev\scripts\measure-tokens.ps1"
  ```

- Result for this task: `tokens: 689692 (689.7k) | samples: 24 | last request pressure: 41478`, exit code `0`.

## Installed DSH

- Verified installed version: `0.3.0-rc.4`
  (`@deepseek-ai/dsh-desktop-runtime` in
  `C:\Users\keyangli\AppData\Local\Programs\DeepSeek Harness\resources\app.asar\dsh\package.json`;
  `resources\runtime\primary-runtime\runtime.json` reports
  `desktopVersion: 0.3.0-rc.4`, and
  `resources\app.asar\dsh\desktop-runtime.json` reports release version
  `0.3.0-rc.4`).
- The Electron application ships DSH inside `resources\app.asar`; there is no
  unpacked DSH source checkout. Paths below are read-only asar paths
  (`...\resources\app.asar\dsh\...`). The relevant installed packages report
  version `0.3.0-rc.4`: `dsh-workspace`, `dsh-api-session-controller`,
  `dsh-api-workspace-controller`, `dsh-session-store`,
  `dsh-client-ui-session`.
- Relevant installed package/service source paths:
  - `node_modules\@deepseek-ai\dsh-workspace\src\index.ts` (compiled:
    `lib\index.js`) — defines `WorkspaceRegistry extends Service` and
    registers the Cordis service name `workspaceRegistry`
    (`super(ctx, 'workspaceRegistry')`).
  - `node_modules\@deepseek-ai\dsh-api-session-controller\src\types.ts`
    (compiled: `lib\types\types.js`) — declares the emit event
    `'api-session/removed'(sessionId: SessionId)`;
    `src\remote-events.ts` lists `api-session/removed` among the host events;
    `src\client\index.ts` (compiled: `lib\client.js`) is the client-side
    subscription path. `src\index.ts` and `src\archived-session-gate.ts` use
    `workspaceRegistry`.
  - `node_modules\@deepseek-ai\dsh-api-workspace-controller\src\index.ts`,
    `src\commands.ts`, `src\feed.ts` — use `workspaceRegistry` for workspace
    commands/feeds.
  - `node_modules\@deepseek-ai\dsh-cordis-host-runner\src\api-catalog.ts` —
    lists `workspaceRegistry` in the host API catalog.
  - `node_modules\@deepseek-ai\dsh-tool-session-control\src\index.ts` — uses
    `workspaceRegistry`.
  - `node_modules\@deepseek-ai\dsh-session-store\src\index.ts` — session
    store package source.

## Missing prerequisites

- None identified for running `npm test`; the repository test suite passes on
  the installed toolchain.
- No live GUI smoke test, DSH restart, plugin install/reinstall, or live
  profile mutation was attempted or authorized; the baseline was gathered
  read-only from the repository and installed files.
