# t2 live WorkspaceRegistry evidence

Installed DSH `0.3.0-rc.4`; source read from the installed asar at
`C:\Users\keyangli\AppData\Local\Programs\DeepSeek Harness\resources\app.asar\dsh\node_modules\@deepseek-ai\...`
and inspected read-only (no live profile mutation).

## Acceptance 2 — no direct profile JSON writes

Command:

```text
git grep -n -E "REGISTRY|writeJsonWithBackup|copyFileSync|workspace\.json" -- index.js
```

Result (the only hit is a comment):

```text
index.js:41: * DSH's in-memory registry; the profile's `workspace.json` is only one of its
```

Commands and results:

```text
git grep -n -E "writeFileSync|renameSync" -- index.js
index.js:14:import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
index.js:256:        renameSync(target.dir, destination);
index.js:265:      writeFileSync(join(trashDir, 'restore-map.json'), `${JSON.stringify(restore, null, 2)}\n`, 'utf8');
```

`renameSync` is the quarantine move and `writeFileSync` is only the existing
`restore-map.json`; neither writes `storages/workspace.json` or
`storages/session_projcache.json`. The projection cache is read once at
`index.js:130` for display metadata (`createdAt`/`cwd`), never written; archived
ids, pins, and workspace membership come from the live registry.

Live-registry wiring:

```text
index.js:18:export const inject = ['webServer', 'workspaceRegistry'];
index.js:296:      await registry.unarchiveSession(id);
index.js:297:      await registry.unpinSession(id);
index.js:299:        if (workspace.sessionIds.includes(id)) await workspace.detachSession(id);
index.js:388:  const registry = ctx.workspaceRegistry;
```

## Acceptance 3 — listing follows the in-memory registry

`listArchivedSessions` reads `registry.archivedSessionIds`,
`registry.pinnedSessionIds`, and `registry.list()` (with each workspace's
`sessionIds`), and never reads `workspace.json`. The fake registry is mutated in
memory and the list path is asserted against it in:

- `test/cleanup.test.mjs:107` — `listing follows the live registry archive set, pins, and workspace membership`.
  It changes the fake archive set, pin set, workspace membership, and workspace
  path, then asserts the listing follows the fake while the stale
  `storages/workspace.json` and `storages/session_projcache.json` stay
  byte-identical.
- `test/cleanup.test.mjs:82` — baseline listing still reports size/workspace/cwd.
- `test/cleanup.test.mjs:133` — empty archive set via the fake registry.

Tests assert the live calls (`unarchiveSession(id)`, `unpinSession(id)`,
`detachSession(id)`) for each cleaned id and none for skipped ids in:

- `test/cleanup.test.mjs:161` — quarantine: only `SESSION_A` is unarchived,
  unpinned, detached from `w-1`, and notified; `workspace.json` unchanged.
- `test/cleanup.test.mjs:252` — archived id with files already gone: registry
  entries are removed through the live calls.
- `test/cleanup.test.mjs:285` — purge mode: live calls and notifications for
  both cleaned ids.
- `test/cleanup.test.mjs:340` — mixed selection with a non-archived and an
  invalid id: calls and notifications only for the two cleaned ids.
- `test/cleanup.test.mjs:405` — live-registry failure for `SESSION_B`: it stays
  archived and unannounced while `SESSION_A` completes.

`npm test` full output: `.dev/session-registry-live-delete/reports/t2-tests.md`
(exit code 0, 19/19 pass).
