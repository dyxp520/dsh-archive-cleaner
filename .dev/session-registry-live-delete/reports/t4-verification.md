# t4 independent verification — live workspaceRegistry cleanup

Verified 2026-12-21 (Asia/Shanghai) from the repository root
`C:\Users\keyangli\Desktop\dsh-archive-cleaner`, branch `main`, baseline
`e1153b7c9a88d8b20f5626fafd682663b794259e`.

This was an independent read-only verification: the commands and source
inspections below were run by the verifier, not copied from the developer's
report. The only repository file written by this task is this evidence file.
No project gates are declared.

## Required reading

- `.dev/session-registry-live-delete/project.md` — read first; native mode,
  no project documents or project gates, no conflict with the brief.
- `.dev/session-registry-live-delete/spec.md` — read; six acceptance criteria.
- `.dev/session-registry-live-delete/env.md` — read; toolchain, repository
  package, installed DSH 0.3.0-rc.4 baseline.

## 1. `npm test` exits 0 — PASS

Command: `npm test` (from the repository root; package script
`node --test "test/*.test.mjs"`).

Result: exit code `0`.

```text
tests 19
pass 19
fail 0
skipped 0
todo 0
duration_ms 323.9794
```

Observed test names:

- resolveDshHome honours DSH_HOME and falls back to ~/.dsh
- lists only archived sessions, with size and workspace
- listing follows the live registry archive set, pins, and workspace membership
- an empty archive set is reported as empty, not as an error
- reports sessions whose directory is already gone instead of failing
- quarantines the selected sessions, mutates the live registry, and notifies once
- refuses ids that are not archived, malformed, or already gone
- an empty selection is a no-op, not a crash
- an archived id whose directory is gone only loses its live registry entries
- purge mode deletes the directories and updates the live registry
- an unknown cleanup mode is rejected before touching anything
- the live registry and the client are touched only for eligible cleaned ids
- a file-move failure is skipped and never announced to the client
- a failed live-registry update is skipped and never announced to the client
- directoryBytes sums nested files and ignores missing paths
- routes are released with the plugin scope and can be registered again
- stale routes left by an older release do not block activation
- only duplicate-route errors are tolerated
- applied routes read the live registry and announce cleaned ids with api-session/removed

## 2. Live registry replaces direct profile JSON writes — PASS

Command: `npm test`; inspection of `index.js`, `test/cleanup.test.mjs`, and
`test/fake-workspace-registry.mjs`.

`index.js` inspection:

- `index.js:22` defines `PROJ_CACHE = ['storages', 'session_projcache.json']`.
- `index.js:130` only reads it: `const cache = readJson(join(home, ...PROJ_CACHE));`.
- The only `writeFileSync` call is `index.js:265`, for
  `join(trashDir, 'restore-map.json')`.
- No code path constructs or writes `storages/workspace.json`; the only
  mentions are documentation comments (`index.js:41`). No code writes
  `storages/session_projcache.json`.
- Cleanup mutations use `registry.unarchiveSession(id)`,
  `registry.unpinSession(id)`, and each owning workspace's
  `workspace.detachSession(id)` (`index.js:294-300`).

`test/fake-workspace-registry.mjs` is an in-memory fake exposing
`archivedSessionIds`, `pinnedSessionIds`, `list()`, `unarchiveSession`,
`unpinSession`, and workspace `detachSession`, and records
`calls.unarchive`, `calls.unpin`, and `calls.detach`.

Assertions in `test/cleanup.test.mjs`:

- `161-209` (quarantine): only A is unarchived/unpinned/detached
  (`lines 191-196`), notification is `[SESSION_A]` (`line 197`), and both
  stale profile JSON files are byte-identical afterwards (`lines 200-201`).
- `340-365` (eligible-only): ids A, C, B, and malformed `nope`; C and `nope`
  are skipped, and the recorded calls/notifications are exactly `[A, B]`
  (`lines 355-361`).
- `367-403` (file-move failure): B fails to move and is never unarchived,
  unpinned, detached, or announced; only A is (`lines 395-399`).
- `405-432` (registry failure): B's `unarchiveSession` throws and B is never
  announced; only A is (`lines 424-428`).

Skipped, malformed, and unarchived ids cause no mutation and no notification.

## 3. Listing follows the live fake registry without rewriting JSON — PASS

Command: `npm test`; inspection of `test/cleanup.test.mjs`.

The test `listing follows the live registry archive set, pins, and workspace
membership` (`test/cleanup.test.mjs:107-131`) starts with a stale
`workspace.json` naming A and B as archived, then in memory calls
`registry.setArchived([SESSION_C])` (line 116), `registry.setPinned([SESSION_C])`
(line 117), `registry.setMembers('w-1', [SESSION_C])` (line 118), and changes
the live workspace path (line 119). It calls `listArchivedSessions` and
asserts the result is exactly C in the renamed workspace, pinned
(`lines 121-125`), while both `workspace.json` and `session_projcache.json`
are unchanged (`lines 126-127`).

The quarantine test also re-lists after cleanup using the mutated live
registry and asserts only the untouched B remains (`lines 203-205`). In
`index.js`, archive ids, pins, workspace labels/membership, and directory
listing come from `liveRegistry(registry)` (lines 44-51, 113-149); the
projection cache is used only for display identity (`lines 127-133`).

## 4. Successful ids notify the client session list; skipped/unarchived/failed ids do not — PASS

Command: `npm test`; inspection of `index.js`, tests, and installed DSH
`0.3.0-rc.4` source inside
`C:\Users\keyangli\AppData\Local\Programs\DeepSeek Harness\resources\app.asar`.

Plugin tests:

- `index.js:392-394` wires `notify` to `ctx.emit('api-session/removed', id)`.
- Unit tests inject a `notify` recorder and assert exactly the successfully
  cleaned ids, including after file-move and registry failures
  (`test/cleanup.test.mjs:197, 355-361, 395, 424`).
- The route-level lifecycle test (`test/lifecycle.test.mjs:131-172`) applies
  the real `apply()`, calls the list and clean routes, and asserts
  `scope.emitted` is exactly
  `[{ event: 'api-session/removed', args: [SESSION] }]` (`line 171`).

Installed DSH source confirms the event is forwarded and drops the row without
a restart (all paths are under `resources\app.asar\dsh\node_modules\@deepseek-ai\`):

- `dsh/package.json` and `dsh-api-session-controller/package.json` report
  version `0.3.0-rc.4`.
- `dsh-api-session-controller/src/types.ts:620-624` declares
  `'api-session/removed'(sessionId: SessionId): void` as the event for a
  Session that left the live Host registry.
- `dsh-api-session-controller/src/remote-events.ts:6` includes
  `api-session/removed` in the Remote Event selection.
- `dsh-api-remotes/src/remote-events.ts:33` allowlists
  `{ event: 'api-session/removed', mode: 'emit', ... }`; its
  `src/index.ts:52-58` registers `ctx.on(event, ...)` listeners that queue
  forwarded Host events.
- The client entry `dsh-api-session-controller/src/client/index.ts:126`
  subscribes with
  `ctx.remote.$on('api-session/removed', (sessionId) => { sessions.handleSessionRemoved(sessionId) })`.
- `src/client/sessions/service.ts:416-418` delegates to the manager;
  `src/client/sessions/manager.ts:689-705` records a `remove` list mutation;
  `manager.ts:585-590` applies it to `this.summaries`;
  `manager.ts:838-839` filters the id out of the summary array;
  `manager.ts:126-128, 758-774` rebuilds the list snapshot from `summaries`.
- `src/client/sessions/service.ts:655-728` projects that snapshot into the
  store's `ids`/`byId` rows, and
  `dsh-client-ui-workspace/src/client/rows/WorkspaceBrowser.tsx:847, 972`
  renders the sidebar browser from `useSessions`, so the row disappears
  immediately.

Cordis `ctx.emit` dispatches through the shared `EventsService` hooks, and the
`api-remotes` listener is registered on the root application context, so the
plugin's emission reaches the forwarding listener. No DSH restart is involved.

Per the recorded project assumption, no live GUI smoke test was performed; this
source/contract check plus the route-level test is the evidence. The success
hint in `client.js:46, 88` also says no restart is needed.

## 5. Legacy safety tests remain and pass — PASS

Command: `npm test`.

- Quarantine + `restore-map.json`: `test/cleanup.test.mjs:161-209`
  (`restore-map.json` asserted at lines 186-188).
- Purge: `test/cleanup.test.mjs:285-324`.
- Invalid id / path-traversal inputs: `test/cleanup.test.mjs:211-235`
  (ids `session-../../etc`, `../../storages/workspace.json`, and `nope` are
  all rejected as `not-archived`; files and registry untouched).
- Empty selection: `test/cleanup.test.mjs:237-250`.
- Empty archive set: `test/cleanup.test.mjs:133-145`.
- Unknown mode: `test/cleanup.test.mjs:326-338`.

All of these tests remain present and pass (19/19, exit 0).

## 6. README and CHANGELOG reflect immediate removal — PASS

Command: inspection of `README.md` and `CHANGELOG.md`.

- `README.md:44` (Chinese) and `README.md:152` (English) state that cleanup
  removes the current sidebar rows immediately with no DSH restart.
- The only remaining restart mentions are unrelated to immediate removal:
  restoring a quarantine directory (`README.md:62, 171`) and installing a
  local checkout (`README.md:90`). No obsolete restart-only restriction
  remains.
- `CHANGELOG.md:3-13` has an `Unreleased` `Fix:` entry describing live
  `workspaceRegistry` updates, no direct `workspace.json` rewrite,
  `api-session/removed` notification, and no DSH restart.

## Project gates

- none

## Result

All six acceptance criteria PASS.

## Git gate

Pre gate succeeded on baseline `e1153b7c9a88d8b20f5626fafd682663b794259e`
with `push=ok`, `clean=true`, `scan_skipped=[]`, and the lease held for t4;
post gate result is recorded in the verifier's report message.
