import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import pkg from "../package.json" with { type: "json" };

const cli = fileURLToPath(new URL("../" + pkg.bin["create-project-cli"], import.meta.url));

function run(...args) {
  const cwd = mkdtempSync(join(tmpdir(), "create-project-"));
  try {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd,
      timeout: 5000,
      encoding: "utf8",
    });
    assert.ifError(result.error);
    assert.deepEqual(readdirSync(cwd), []);
    return result;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("help describes usage without starting the wizard", () => {
  for (const args of [["--help"], ["my-project", "-h"]]) {
    const { status, stdout, stderr } = run(...args);
    assert.equal(status, 0, stderr);
    assert.match(stdout, /npx github:abloom12\/create-project-cli \[destination\]/i);
    assert.match(stdout, /-h, --help/);
    assert.match(stdout, /-v, --version/);
    assert.equal(stderr, "");
  }
});

test("version prints only the installed package version", () => {
  for (const flag of ["--version", "-v"]) {
    const { status, stdout, stderr } = run(flag);
    assert.equal(status, 0, stderr);
    assert.equal(stdout.trim(), pkg.version);
    assert.equal(stderr, "");
  }
});

test("unsupported options explain how to find the valid flags", () => {
  const { status, stdout, stderr } = run("--force");
  assert.equal(status, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /--force/);
  assert.match(stderr, /--help/);
  assert.doesNotMatch(stderr, /\n\s+at /);
});

test("extra arguments are rejected before the wizard starts", () => {
  const { status, stdout, stderr } = run("one", "two");
  assert.equal(status, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /one destination/i);
  assert.match(stderr, /--help/);
});
