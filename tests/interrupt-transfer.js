import assert from "node:assert/strict";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const files = readdirSync(join(process.env.FIXTURE, "starter"));

// Check between I/O turns in the CLI process so a slow test runner can't miss the transfer.
function interrupt() {
  const copied = readdirSync("app");
  if (!copied.length) return setImmediate(interrupt).unref();
  const pending = files.findLast((file) => !copied.includes(file));
  assert.ok(pending, "Transfer finished before Ctrl+C");
  if (process.env.COLLISION === "yes") writeFileSync(join("app", pending), "mine", { flag: "wx" });
  process.kill(process.pid, "SIGINT");
}
interrupt();
