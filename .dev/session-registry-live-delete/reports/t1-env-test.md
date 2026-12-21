# t1 — test command baseline evidence

- Date: 2026-12-21 (Asia/Shanghai)
- Repository: `C:\Users\keyangli\Desktop\dsh-archive-cleaner`
- Command: `npm test` (from repository root; package script: `node --test "test/*.test.mjs"`)
- Node: `v24.22.0`
- npm: `11.19.1`
- Exit code: `0`
- Result: 14 tests, 14 passed, 0 failed, 0 skipped.

## Decisive output

```text
> dsh-archive-cleaner@0.2.4 test
> node --test "test/*.test.mjs"

✔ resolveDshHome honours DSH_HOME and falls back to ~/.dsh (1.7255ms)
✔ lists only archived sessions, with size and workspace (11.8231ms)
✔ an empty archive set is reported as empty, not as an error (6.1094ms)
✔ reports sessions whose directory is already gone instead of failing (8.6584ms)
✔ quarantines the selected sessions, prunes the registry and keeps the rest (25.0465ms)
✔ refuses ids that are not archived, malformed, or already gone (8.4645ms)
✔ an empty selection is a no-op, not a crash (6.1995ms)
✔ an archived id whose directory is gone only loses its registry entry (12.3467ms)
✔ purge mode deletes the directories instead of quarantining them (15.4304ms)
✔ an unknown cleanup mode is rejected before touching anything (7.2842ms)
✔ directoryBytes sums nested files and ignores missing paths (6.986ms)
✔ routes are released with the plugin scope and can be registered again (2.3362ms)
✔ stale routes left by an older release do not block activation (0.3965ms)
✔ only duplicate-route errors are tolerated (0.6619ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 276.0963
```
