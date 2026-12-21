# Blocked paths

- Evidence files named `*.log` under `.dev/session-registry-live-delete/reports/`: `.gitignore:2:*.log` ignores them and the native Git gate refuses the declared evidence path at `pre` (`ignored-evidence`, `lease=none`). Evidence: t1 gate-blocked report and `git check-ignore -v .dev/session-registry-live-delete/reports/t1-env-test.log` → `.gitignore:2:*.log`. Use non-ignored evidence suffixes (`.md`/`.txt`) or get explicit authorization to change `.gitignore`; do not force-add.
