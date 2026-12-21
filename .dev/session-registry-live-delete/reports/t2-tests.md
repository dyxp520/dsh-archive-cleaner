# t2 test evidence

Command: `npm test` (repository root, Node v24.22.0, npm 11.19.1)
Result: exit code `0`; all tests from `test/cleanup.test.mjs` and `test/lifecycle.test.mjs` passed.

```text
> dsh-archive-cleaner@0.2.4 test
> node --test "test/*.test.mjs"

✔ resolveDshHome honours DSH_HOME and falls back to ~/.dsh (1.82ms)
✔ lists only archived sessions, with size and workspace (35.955ms)
✔ listing follows the live registry archive set, pins, and workspace membership (9.6925ms)
✔ an empty archive set is reported as empty, not as an error (8.1021ms)
✔ reports sessions whose directory is already gone instead of failing (9.0485ms)
✔ quarantines the selected sessions, mutates the live registry, and notifies once (14.1661ms)
✔ refuses ids that are not archived, malformed, or already gone (7.4605ms)
✔ an empty selection is a no-op, not a crash (4.7926ms)
✔ an archived id whose directory is gone only loses its live registry entries (6.5547ms)
✔ purge mode deletes the directories and updates the live registry (8.8304ms)
✔ an unknown cleanup mode is rejected before touching anything (7.0994ms)
✔ the live registry and the client are touched only for eligible cleaned ids (13.1889ms)
✔ a file-move failure is skipped and never announced to the client (14.691ms)
✔ a failed live-registry update is skipped and never announced to the client (10.8657ms)
✔ directoryBytes sums nested files and ignores missing paths (4.9871ms)
✔ routes are released with the plugin scope and can be registered again (2.4822ms)
✔ stale routes left by an older release do not block activation (0.3236ms)
✔ only duplicate-route errors are tolerated (0.3707ms)
✔ applied routes read the live registry and announce cleaned ids with api-session/removed (33.6576ms)
ℹ tests 19
ℹ suites 0
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 314.0114

```

