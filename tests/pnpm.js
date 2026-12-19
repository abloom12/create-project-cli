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
echo "lockfileVersion: '9.0'" > pnpm-lock.yaml
trap 'echo "pnpm received SIGINT"; exit 130' INT
case "$PNPM_RESULT" in
  interrupted) kill -INT $$ ;;
  interrupt-cli)
    parent=$PPID
    kill -INT "$parent"
    while kill -0 "$parent" 2>/dev/null; do /bin/sleep 0.05; done
    exit 1
    ;;
esac
`,
    { mode: 0o755 },
  );
}
