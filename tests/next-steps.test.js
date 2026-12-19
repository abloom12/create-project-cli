import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fixture } from "./fixture.js";
import { providePnpm } from "./pnpm.js";

test("the cd command works for a nested Destination before deferred installation", async (t) => {
  const { cwd, run } = fixture(t);
  const destination = "workspaces/Lee's $HOME project";
  const { status, stdout, stderr } = await run(destination);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /cd .*npm install -g pnpm.*pnpm install.*GitHub.*setup-matt-pocock-skills/s);
  const command = stdout.match(/cd .+/)[0];
  const directory = execFileSync("/bin/sh", ["-c", command + " && pwd -P"], {
    cwd,
    encoding: "utf8",
  });
  assert.equal(directory.trim(), realpathSync(join(cwd, destination)));
});

test("after installing in dot, hand off GitHub and Agent setup without changing agent instructions", async (t) => {
  const { cwd, bin, starter, start } = fixture(t);
  providePnpm(bin);
  const instructions = "Follow docs/agents/issue-tracker.md";
  writeFileSync(join(starter, "AGENTS.md"), instructions);
  mkdirSync(join(starter, "docs/agents"), { recursive: true });
  writeFileSync(join(starter, "docs/agents/issue-tracker.md"), "Use the Starter's repository");
  const { child, done } = start(["."]);
  child.stdin.end("y");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /created.*(?:\bcd |pnpm install)/is);
  assert.match(
    stdout,
    /GitHub.*git remote add origin.*coding agent.*setup-matt-pocock-skills.*docs\/agents\/issue-tracker\.md/is,
  );
  assert.equal(readFileSync(join(cwd, "AGENTS.md"), "utf8"), instructions);
  assert.equal(existsSync(join(cwd, "docs/agents/issue-tracker.md")), false);
  assert.equal(existsSync(join(cwd, ".git")), false);
});

test("the selected Starter can omit GitHub and Agent setup from its next steps", async (t) => {
  const { start } = fixture(t, { multipleStarters: true });
  const { child, done } = start(["app"]);
  child.stdin.end("\x1b[B\r");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Minimal JS.*cd .*pnpm install/s);
  assert.doesNotMatch(stdout, /GitHub|setup-matt-pocock-skills/);
});

test("an alias of the current directory through a linked parent omits cd", async (t) => {
  const { root, cwd, run } = fixture(t);
  symlinkSync(root, join(root, "alias"));
  const { status, stdout, stderr } = await run(join(root, "alias/work"));
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(cwd, "package.json")));
  assert.doesNotMatch(stdout, /\bcd /);
});

test("a different spelling of the current directory on case-insensitive filesystems omits cd", async (t) => {
  const { root, cwd, run } = fixture(t);
  const destination = join(root, "WORK");
  if (!existsSync(destination)) return t.skip("Case-sensitive filesystem");
  const { status, stdout, stderr } = await run(destination);
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(cwd, "package.json")));
  assert.doesNotMatch(stdout, /\bcd /);
});
