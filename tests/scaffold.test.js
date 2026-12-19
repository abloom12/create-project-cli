import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fixture } from "./fixture.js";
import { providePnpm } from "./pnpm.js";

test("scaffolds the default branch into a new nested Destination without renaming the package", async (t) => {
  const { cwd, requests, tmp, run } = fixture(t);
  const { status, stdout, stderr } = await run("nested/my project");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Fullstack TypeScript/);
  assert.equal(
    readFileSync(requests, "utf8").trim(),
    "https://codeload.github.com/abloom12/fullstack-ts-starter/tar.gz/HEAD",
  );
  assert.equal(
    readFileSync(join(cwd, "nested/my project/package.json"), "utf8"),
    '{"name":"original"}',
  );
  assert.deepEqual(readdirSync(tmp), []);
});

test("dot preserves the existing Git checkout and linked skills while omitting source history and the tracker guide", async (t) => {
  const { cwd, starter, run } = fixture(t);
  mkdirSync(join(cwd, ".git"));
  writeFileSync(join(cwd, ".git/config"), '[remote "origin"]\nurl = my-repository');
  const files = {
    "AGENTS.md": "See docs/agents/issue-tracker.md",
    "GLOSSARY.md": "Language",
    ".gitignore": "node_modules",
    "pnpm-workspace.yaml": "packages: []",
    "docs/adr/0001.md": "Decision",
    "docs/agents/domain.md": "Domain",
    "docs/agents/triage-labels.md": "Labels",
    ".agents/skills/example/SKILL.md": "Example",
  };
  for (const [path, content] of Object.entries({
    ...files,
    ".git/config": "old remote",
    ".git/HEAD": "history",
    "docs/agents/issue-tracker.md": "old tracker",
  })) {
    mkdirSync(dirname(join(starter, path)), { recursive: true });
    writeFileSync(join(starter, path), content);
  }
  mkdirSync(join(starter, ".claude/skills"), { recursive: true });
  symlinkSync("../../.agents/skills/example", join(starter, ".claude/skills/example"));
  writeFileSync(join(starter, "script"), "#!/bin/sh", { mode: 0o755 });
  const { status, stderr } = await run(".");
  assert.equal(status, 0, stderr);
  assert.deepEqual(readdirSync(join(cwd, ".git")), ["config"]);
  assert.equal(
    readFileSync(join(cwd, ".git/config"), "utf8"),
    '[remote "origin"]\nurl = my-repository',
  );
  assert.equal(existsSync(join(cwd, "docs/agents/issue-tracker.md")), false);
  for (const [path, content] of Object.entries(files))
    assert.equal(readFileSync(join(cwd, path), "utf8"), content);
  assert.equal(readlinkSync(join(cwd, ".claude/skills/example")), "../../.agents/skills/example");
  assert.equal(readFileSync(join(cwd, ".claude/skills/example/SKILL.md"), "utf8"), "Example");
  assert.ok(statSync(join(cwd, "script")).mode & 0o100);
});

test("rejects existing work, including a .git file or symlink, before downloading", async (t) => {
  const { cwd, root, requests, run } = fixture(t);
  const project = join(cwd, "project");
  mkdirSync(project);
  writeFileSync(join(project, ".env"), "keep");
  mkdirSync(join(cwd, "worktree"));
  writeFileSync(join(cwd, "worktree/.git"), "gitdir: ../checkout");
  mkdirSync(join(cwd, "linked"));
  symlinkSync(root, join(cwd, "linked/.git"));
  symlinkSync(project, join(cwd, "alias"));
  for (const path of [project, "worktree", "linked", "alias", "project/.env"]) {
    const { status, stderr } = await run(path);
    assert.equal(status, 1, stderr);
    assert.match(stderr, /empty directory/i);
  }
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(project), [".env"]);
  assert.equal(readFileSync(join(project, ".env"), "utf8"), "keep");
});

test("rechecks an absolute Destination before transfer and preserves files added during download", async (t) => {
  const { cwd, tmp, start } = fixture(t);
  const path = join(cwd, "new-file");
  const { status, stderr } = await start([cwd], { env: { DOWNLOAD: "concurrent" } }).done;
  assert.equal(status, 1);
  assert.match(stderr, /empty directory/i);
  assert.deepEqual(readdirSync(cwd), ["new-file"]);
  assert.equal(readFileSync(path, "utf8"), "mine");
  assert.deepEqual(readdirSync(tmp), []);
});

test("a failed download leaves no Destination or stale archive and permits a retry", async (t) => {
  const { cwd, tmp, start, run } = fixture(t);
  const project = join(cwd, "retry");
  const { status, stderr } = await start([project], { env: { DOWNLOAD: "failed" } }).done;
  assert.equal(status, 1);
  assert.match(stderr, /download.*503/i);
  assert.equal(existsSync(project), false);
  assert.deepEqual(readdirSync(tmp), []);
  const retry = await run(project);
  assert.equal(retry.status, 0, retry.stderr);
  assert.ok(existsSync(join(project, "package.json")));
});

test("cancelling a partial download cleans temporary files and leaves an empty Destination retryable", async (t) => {
  const { cwd, tmp, start, run } = fixture(t);
  const { status, stderr } = await start(["."], { env: { DOWNLOAD: "interrupt" } }).done;
  assert.equal(status, 130, stderr);
  assert.match(stderr, /cancel/i);
  assert.deepEqual(readdirSync(cwd), []);
  assert.deepEqual(readdirSync(tmp), []);
  const retry = await run(".");
  assert.equal(retry.status, 0, retry.stderr);
  assert.ok(existsSync(join(cwd, "package.json")));
});

for (const kind of ["relative symlink", "deeply nested file"]) {
  test(`an unextracted ${kind} stops Scaffolding before transfer or installation`, async (t) => {
    const { cwd, starter, tmp, bin, start } = fixture(t);
    if (kind === "relative symlink") {
      mkdirSync(join(starter, "docs"));
      symlinkSync("docs/../package.json", join(starter, "manifest"));
    } else {
      // The file fits in the Destination but exceeds PATH_MAX in temporary storage.
      const limit = process.platform === "darwin" ? 1024 : 4096;
      const length = limit - Buffer.byteLength(join(cwd, "app", "manifest")) - 12;
      const directory = join(starter, ("x".repeat(99) + "/").repeat(Math.floor(length / 100) - 1));
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, "manifest" + "x".repeat(100 + (length % 100))), "contents");
    }
    providePnpm(bin);
    const { child, done } = start(["app"]);
    child.stdin.end("y");
    const { status, stdout, stderr } = await done;
    assert.equal(status, 1, stderr);
    assert.match(stderr, /extract.*manifest/i);
    assert.doesNotMatch(stdout, /Running pnpm|created in/);
    assert.deepEqual(readdirSync(cwd), []);
    assert.deepEqual(readdirSync(tmp), []);
  });
}
