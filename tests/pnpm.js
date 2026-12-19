import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function providePnpm(bin) {
  writeFileSync(
    join(bin, "pnpm"),
    `#!/bin/sh
if [ "$*" = "--version" ]; then echo 10.34.5; exit 0; fi
echo "Running pnpm $* in $PWD"
[ "$*" = install ] && [ -f package.json ] || exit 1
if [ "$PNPM_RESULT" = failed ]; then echo "Cannot fetch packages" >&2; exit 1; fi
if [ "$PNPM_RESULT" = interrupted ]; then kill -INT $$; fi
if [ "$PNPM_RESULT" = interrupt-cli ]; then kill -INT "$PPID"; /bin/sleep 1; fi
echo "lockfileVersion: '9.0'" > pnpm-lock.yaml
`,
    { mode: 0o755 },
  );
}
