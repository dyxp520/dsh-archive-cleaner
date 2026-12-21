# Plan — Live archived-session deletion through WorkspaceRegistry

| # | Task | Tier | Executor | Files/modules | Depends on |
|---|---|---|---|---|---|
| t1 | Environment baseline | standard | default | `.dev/session-registry-live-delete/env.md` | — |
| t2 | Core host fix and tests | complex | default | `index.js`, `client.js` (only if needed), `test/` | t1 |
| t3 | Documentation update | standard | default | `README.md`, `CHANGELOG.md` | t2 |
| t4 | Independent verification | complex | default | `.dev/session-registry-live-delete/reports/` | t2, t3 |
| t5 | Closing | complex | default | `.dev/session-registry-live-delete/summary.md` | t4 |

## Project supplements
- Profile: `.dev/session-registry-live-delete/project.md` — prompt authority; project documents consulted: none.
- Project gates/checklists: none.
- Required reading / records / evidence sinks: none beyond `.dev/session-registry-live-delete/reports/`.
- Git gate: native `node "<skill-base>/scripts/git-sync.mjs"`; push is mandatory at every agent boundary.
- Deployment hold: tag/release/publish/install/reinstall/deploy require explicit authorization.

## Commit policy
- Project rules: skill defaults; task commit `<task-id>: <one-line objective>`; checkpoints `chore(sync): checkpoint ...`.
- Push: mandatory for source/task/checkpoint commits; no local-only completion.
- Tag/release/publish/install/reinstall/deploy: held absent explicit authorization.

## Gate 2 decisions
- Git gate result: clean and synced; remote ref verified at `a61fe8d33e39a1748b21fe1e803a5eecec756845` (captain spec/plan commit).
- Dirty work: checkpointed and pushed by the gate; no untouched pre-existing dirt policy.
- State/evidence ignore status: `.dev/session-registry-live-delete/` is not ignored; commit included.
- Inherited project decisions: none; no project documents.
- Checkpoint/replacement: none.

## Captain exceptions
- none
