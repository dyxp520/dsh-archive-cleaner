# Live archived-session deletion through WorkspaceRegistry

## Authority
- Source: current user instruction “你按照正确的修复方向修复” plus the preceding diagnosis's correct-fix direction — native highest authority below the current instruction.
- Project supplements: none (no project documents or gates found).
- Conflicts: none.

## Context
The plugin edits `workspace.json` and `session_projcache.json` directly, but DSH's WorkspaceRegistry keeps authoritative in-memory state and later rewrites the JSON, so cleaned sessions come back in the sidebar. The fix uses live host services and notifies the client session list.

## Requirements
1. Archived, pinned, and workspace-membership mutations go through `ctx.workspaceRegistry`; never write the profile JSON files directly.
2. `listArchivedSessions` reads the live archived set and membership from the registry; disk sizes and session directories remain the plugin's concern.
3. Quarantine/purge file operations, `restore-map.json`, mode/id/path safety checks, and skip reporting remain unchanged.
4. Successful cleanup removes the affected rows from the live client session list/sidebar without restarting DSH.
5. Existing tests still pass and new tests cover the live-registry and notification behavior.
6. README and CHANGELOG describe the corrected behavior; the obsolete restart-only limitation is removed.

## Acceptance criteria
1. `npm test` exits 0. (command: `npm test`)
2. `index.js` no longer writes `storages/workspace.json` or `storages/session_projcache.json`; tests provide a fake `workspaceRegistry` and assert `unarchiveSession(id)`, `unpinSession(id)`, and the owning workspace's `detachSession(id)` are called for each eligible cleaned id and not for skipped ids. (command: `npm test` plus inspection of `index.js`; evidence: reports/t1-registry.log)
3. Tests change the fake registry's archived set and workspace membership in memory, call `listArchivedSessions`, and assert the result follows the fake registry without any JSON rewrite. (command: `npm test`; evidence: reports/t1-list.log)
4. Tests assert that each successfully cleaned id triggers the host-side notification consumed by the client session-list layer (`api-session/removed` or the chosen supported path), and that skipped, unarchived, or failed ids do not. The verifier confirms against installed DSH `0.3.0-rc.4` source that the client/subscription path actually drops the row without a DSH restart. (command: `npm test`; inspection evidence: reports/t1-notify.log)
5. Quarantine, purge, `restore-map.json`, invalid id, path-traversal, empty-selection, and empty-archive-set tests remain and pass. (command: `npm test`; evidence: reports/t1-fileops.log)
6. README no longer claims a DSH restart is required to remove runtime-cleaned sessions from the sidebar, and CHANGELOG has a fix entry. (command: inspection of `README.md` and `CHANGELOG.md`; evidence: reports/t2-docs.log)

## Assumptions
- The four actions in the preceding diagnosis are the requested fix direction — `(derived — prompt silent; conservative assumption)` — current instruction refers to that direction.
- The implementation targets installed DSH `0.3.0-rc.4`; no live profile mutation, install, reload, or restart is authorized — `(derived — prompt silent; conservative assumption)` — this is a repository fix task.
- A live GUI smoke test is out of scope; unit tests plus installed-DSH source compatibility confirmation are the acceptance evidence — `(derived — prompt silent; conservative assumption)` — the running DSH cannot be safely restarted/reinstalled here.
- The sidebar must drop cleaned rows without a DSH restart through the narrowest supported host/client notification or refresh path — `(derived — prompt silent; conservative assumption)` — derived from the prior diagnosis.

## Out of scope
- Installing or reloading the plugin in the live profile, restarting DSH, or editing the user's profile data.
- Adding a new upstream DSH session-delete API or changing DSH itself.
- Unrelated UI redesign, tag/release/publish/deploy.
