# t5 closing verification — full test suite

- Date: 2026-12-21 (Asia/Shanghai)
- Repository: `C:\Users\keyangli\Desktop\dsh-archive-cleaner`, branch `main`
- Pre-gate baseline: `d8df6420a9f8571226777d8d02cf0df964976fd6`
- Command: `npm test` (from repository root; package script `node --test "test/*.test.mjs"`)
- Node: `v24.22.0`, npm: `11.19.1`
- Result: exit code `0`; `tests 19`, `pass 19`, `fail 0`, `skipped 0`, `todo 0`.
- Scope: read-only test execution plus this evidence file and the closing summary; no source, test, config, manifest, lockfile, `.gitignore`, installed DSH, or live profile data was changed.

## Full output

```text
> dsh-archive-cleaner@0.2.4 test
> node --test "test/*.test.mjs"

✔ resolveDshHome honours DSH_HOME and falls back to ~/.dsh (3.5003ms)
✔ lists only archived sessions, with size and workspace (19.047ms)
✔ listing follows the live registry archive set, pins, and workspace membership (14.8474ms)
✔ an empty archive set is reported as empty, not as an error (13.1819ms)
✔ reports sessions whose directory is already gone instead of failing (12.1379ms)
✔ quarantines the selected sessions, mutates the live registry, and notifies once (30.1145ms)
✔ refuses ids that are not archived, malformed, or already gone (14.6241ms)
✔ an empty selection is a no-op, not a crash (10.8863ms)
✔ an archived id whose directory is gone only loses its live registry entries (13.8188ms)
✔ purge mode deletes the directories and updates the live registry (16.0678ms)
✔ an unknown cleanup mode is rejected before touching anything (10.889ms)
✔ the live registry and the client are touched only for eligible cleaned ids (19.8316ms)
✔ a file-move failure is skipped and never announced to the client (23.2564ms)
✔ a failed live-registry update is skipped and never announced to the client (19.9161ms)
✔ directoryBytes sums nested files and ignores missing paths (11.599ms)
✔ routes are released with the plugin scope and can be registered again (5.3196ms)
✔ stale routes left by an older release do not block activation (1.2119ms)
✔ only duplicate-route errors are tolerated (1.3647ms)
✔ applied routes read the live registry and announce cleaned ids with api-session/removed (30.9763ms)
ℹ tests 19
ℹ suites 0
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 494.6869
EXIT=0
```
