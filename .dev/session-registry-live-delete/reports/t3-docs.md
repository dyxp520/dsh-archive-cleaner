# t3 documentation evidence

Task: `t3` — document the live `workspaceRegistry` cleanup behavior and remove the
obsolete restart-only limitation. No code or tests were changed.

## Required reading (compliance)

- `.dev/session-registry-live-delete/project.md` — read.
- `.dev/session-registry-live-delete/spec.md` — read.
- `.dev/session-registry-live-delete/env.md` — read.
- `.dev/session-registry-live-delete/blocked.md` — read (only blocker recorded:
  ignored `*.log` evidence; a non-ignored `.md` evidence path is used here).

## Acceptance 1 — README describes live-registry cleanup, no restart claim

Command: `grep -n "重启\|restart" README.md`

Result (5 matches):

```text
README.md:44:| 清理完成 | 当前侧栏立即移除这些会话，无需重启 DSH |
README.md:62:| **隔离**（默认） | `rename()` 到 `.session-trash/<时间戳>/<id>`，写 `restore-map.json` 记录原路径与工作区 | 可以：把目录搬回 `restore-map.json` 里的路径，重启即可 |
README.md:90:然后 `pnpm install --dir <profile>`，重启 DSH。
README.md:152:| Cleanup finishes | The current sidebar drops those rows immediately — no DSH restart needed |
README.md:171:| **Quarantine** (default) | `rename()` into `.session-trash/<timestamp>/<id>`, with a `restore-map.json` recording the original path and workspace | Yes — move the directory back and restart |
```

The only remaining restart mentions are the install step (line 90) and manual
quarantine restore (lines 62 and 171). No README sentence says a
runtime-cleaned session needs a DSH restart to leave the sidebar.

Behavior now documented in both language sections:

- Chinese (`README.md:65-68`): cleanup goes through the live
  `workspaceRegistry` (`unarchiveSession`, `unpinSession`, owning workspace's
  `detachSession`) and emits `api-session/removed` so the current sidebar's
  session list drops the row immediately; `workspace.json` is not read or
  written and `session_projcache.json` is used only for displayed creation
  time and cwd.
- English (`README.md:174-178`): same live-registry/`api-session/removed`
  description and immediate current-sidebar removal, no `workspace.json`
  read/write, `session_projcache.json` display metadata only.
- The Chinese and English step tables now end with "清理完成 / Cleanup
  finishes" and "当前侧栏立即移除 / the current sidebar drops those rows
  immediately — no DSH restart needed" (lines 44 and 152).
- Both Safety sections describe live-registry APIs and no direct
  `workspace.json` edits (lines 96, 101, 195, 201); the old
  `*.bak-<timestamp>` registry-backup claim was removed.
- The obsolete "restart needed for runtime cleanup" Known-limitation bullet was
  removed in both sections; the stale "reads workspace.json directly"
  limitation was replaced with the actual source (live registry for archive
  membership, `session_projcache.json` for display metadata) at lines 109 and
  209-211.
- Test-coverage descriptions now mention live-registry cleanup and
  `api-session/removed` notification (lines 118 and 221).

## Acceptance 2 — CHANGELOG fix entry without version/release metadata

Inspection of `CHANGELOG.md:3-13`: new top section `## Unreleased` (no version
bump, no date/release metadata) containing:

- `Fix:` live `workspaceRegistry` cleanup (`unarchiveSession`,
  `unpinSession`, `detachSession`) instead of rewriting `workspace.json`, plus
  `api-session/removed` so the current sidebar drops cleaned rows immediately
  without a DSH restart; live-registry listing so cleaned sessions do not come
  back.
- `Test:` live-registry listing/mutations, immediate sidebar removal
  notification, and skipped ids.

Matches the existing `- Fix:` / `- Test:` entry style. No `package.json` diff
(version remains `0.2.4`).

## Acceptance 3 — tests and scope

Command: `npm test` (from repository root)

Result: exit code `0`; `tests 19`, `pass 19`, `fail 0`, `skipped 0`,
`duration_ms 284.4955`. Decisive lines:

```text
ℹ tests 19
ℹ pass 19
ℹ fail 0
ℹ skipped 0
EXIT=0
```

Scope check before the evidence file was added:

```text
$ git status --short
 M CHANGELOG.md
 M README.md
$ git diff --name-only
CHANGELOG.md
README.md
```

Only declared documentation files were modified; this evidence file under
`.dev/session-registry-live-delete/reports/` is the only added file. No source,
test, `package.json`, lockfile, `.gitignore`, installed DSH, or live profile
file was changed.

Evidence path is non-ignored: `git check-ignore -v
.dev/session-registry-live-delete/reports/t3-docs.md` produced no output
(exit 1).
