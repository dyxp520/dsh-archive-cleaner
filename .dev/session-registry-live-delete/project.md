# Project profile — Live archived-session deletion through WorkspaceRegistry

## Authority
- Mode: native — resolved by `resolve-mode.mjs`: marker `null`, manifestMode `null`.
- Prompt source: current user instruction “你按照正确的修复方向修复” plus the preceding diagnosis's four-point fix direction — highest authority below the direct current instruction.
- Project documents consulted: none (`AGENTS.md`, `HANDOFF.md`, `CONTRIBUTING.md`, `CLAUDE.md` absent).
- Supplemental constraints: none.
- Conflicts: none.

## Supplements (prompt-uncovered items)
- Project acceptance checklist/gates: none.
- Required reading: none.
- Records / evidence sinks: `.dev/session-registry-live-delete/reports/` — assigned workers.
- Environment installs: not authorized; do not install or reinstall tools, packages, or plugins.

## State and roles
- State directory: `.dev/session-registry-live-delete/` — write scope authorized; commit included; `git check-ignore -v` shows it is not ignored.
- Role mapping: current user instruction invokes dispatch-dev — the captain schedules and verifies reports; dispatched workers develop, verify, and close.
- Captain exceptions: none.

## Commit policy
- Project rules: skill defaults; task commit `<task-id>: <one-line objective>`; checkpoints `chore(sync): checkpoint ...`.
- Git gate: native `node "<skill-base>/scripts/git-sync.mjs"`.
- Push: mandatory; verified by remote ref.
- Holds: tag, release, publish, install/reinstall, deploy, and live profile mutation are not authorized.

## Assumptions
- “正确修复方向” means the four actions in the preceding diagnosis: live `workspaceRegistry` APIs, no direct registry/cache writes, live-registry listing, and immediate sidebar session-list removal — `(derived — prompt silent; conservative assumption)` — derived from the user's reference to that answer.
- The target is the repository's installed-DSH baseline: DSH `0.3.0-rc.4` and plugin `0.2.4`; no live profile change is authorized — `(derived — prompt silent; conservative assumption)` — prompt asks for a code fix only.
- A full live GUI smoke test is not required; unit tests plus an installed-DSH source/contract compatibility check are sufficient evidence — `(derived — prompt silent; conservative assumption)` — the dispatch session cannot safely restart or reinstall the running DSH.
- The sidebar must drop cleaned rows without a DSH restart, via the narrowest supported host/client notification or refresh path — `(derived — prompt silent; conservative assumption)` — derived from the prior diagnosis's correct-fix direction.
