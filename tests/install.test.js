import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fixture } from "./fixture.js";
import { providePnpm } from "./pnpm.js";

function checkProject(cwd) {
  assert.equal(readFileSync(join(cwd, "app/package.json"), "utf8"), '{"name":"original"}');
}

test("missing pnpm skips the question and explains both installation steps", async (t) => {
  const { cwd, run } = fixture(t);
  const { status, stdout, stderr } = await run("app");
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /install dependencies.*\?/i);
  assert.match(stdout, /npm install -g pnpm[\s\S]*pnpm install/);
  checkProject(cwd);
});

test("accepting the default runs pnpm install in the completed Destination", async (t) => {
  const { cwd, bin, start } = fixture(t);
  providePnpm(bin);
  const { child, done } = start(["app"]);
  child.stdin.end("\r");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.match(stdout, /install dependencies.*\?/i);
  assert.match(stdout, /Running pnpm install in /);
  checkProject(cwd);
  assert.match(readFileSync(join(cwd, "app/pnpm-lock.yaml"), "utf8"), /lockfileVersion/);
});

test("declining scaffolds without running pnpm and shows how to install later", async (t) => {
  const { cwd, bin, start } = fixture(t);
  providePnpm(bin);
  const { child, done } = start(["app"]);
  child.stdin.end("n");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /Running pnpm|npm install -g/);
  assert.match(stdout, /pnpm install/);
  checkProject(cwd);
});

test("cancelling at the installation question exits before download or writes", async (t) => {
  const { cwd, bin, requests, start } = fixture(t);
  providePnpm(bin);
  const { child, done } = start(["app"]);
  child.stdin.end("\x03");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 130, stderr);
  assert.match(stderr, /cancel/i);
  assert.doesNotMatch(stdout, /Running pnpm/);
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(cwd), []);
});

test("installation failure preserves the project and explains how to retry", async (t) => {
  const { cwd, bin, start } = fixture(t);
  providePnpm(bin);
  const { child, done } = start(["app"], { env: { PNPM_RESULT: "failed" } });
  child.stdin.end("y");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 1);
  assert.match(stderr, /Cannot fetch packages/);
  assert.doesNotMatch(stderr, /--help/);
  assert.match(stdout, /created[\s\S]*installation failed[\s\S]*pnpm install/i);
  checkProject(cwd);
});

for (const result of ["interrupted", "interrupt-cli"])
  test(`interruption (${result}) leaves a completed project and a retry command`, async (t) => {
    const { cwd, bin, start } = fixture(t);
    providePnpm(bin);
    const { child, done } = start(["app"], { env: { PNPM_RESULT: result } });
    child.stdin.end("y");
    const { status, stdout, stderr } = await done;
    assert.equal(status, 130, stderr);
    assert.match(stdout, /created[\s\S]*installation interrupted[\s\S]*pnpm install/i);
    assert.match(stdout, /pnpm received SIGINT/);
    checkProject(cwd);
  });

test("a pnpm executable that cannot start still gives installation recovery advice", async (t) => {
  const { cwd, bin, start } = fixture(t);
  writeFileSync(join(bin, "pnpm"), "#!/missing-interpreter\n", { mode: 0o755 });
  const { child, done } = start(["app"]);
  child.stdin.end("y");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 1);
  assert.doesNotMatch(stderr, /--help/);
  assert.match(stdout, /created[\s\S]*installation failed[\s\S]*pnpm install/i);
  checkProject(cwd);
});

test("accepting installation cannot run pnpm after a failed download", async (t) => {
  const { cwd, bin, start } = fixture(t);
  providePnpm(bin);
  const { child, done } = start(["."], { env: { DOWNLOAD: "failed" } });
  child.stdin.end("y");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 1);
  assert.match(stderr, /download.*503/i);
  assert.doesNotMatch(stdout, /Running pnpm|pnpm install/);
  assert.deepEqual(readdirSync(cwd), []);
});

test("a relative PATH still finds the same pnpm after changing to the Destination", async (t) => {
  const { cwd, bin, start } = fixture(t);
  providePnpm(bin);
  const { child, done } = start(["app"], { env: { PATH: "../bin" } });
  child.stdin.end("y");
  const { status, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(cwd, "app/pnpm-lock.yaml")));
});

for (const decision of ["accepted", "unavailable"]) {
  test(`Ctrl+C during transfer shows next steps without installing (pnpm ${decision})`, async (t) => {
    const { cwd, bin, starter, tmp, start } = fixture(t);
    if (decision === "accepted") providePnpm(bin);
    const app = join(cwd, "app");
    for (let i = 0; i < 300; i++) writeFileSync(join(starter, `file-${i}`), "contents");
    const files = readdirSync(starter);
    const { child, done } = start(["app"]);
    if (decision === "accepted") child.stdin.end("y");

    // Interrupt only once files start appearing in the Destination.
    const copied = await t.waitFor(
      () => {
        const count = readdirSync(app).length;
        assert.ok(count > 0);
        return count;
      },
      { interval: 1, timeout: 5000 },
    );
    child.kill("SIGINT");
    const { status, stdout, stderr } = await done;

    assert.ok(copied < files.length);
    assert.equal(status, 130, stderr);
    assert.deepEqual(readdirSync(app), files);
    assert.deepEqual(readdirSync(tmp), []);
    assert.doesNotMatch(stderr, /cancel/i);
    assert.doesNotMatch(stdout, /Running pnpm|Retry dependency installation/);
    if (decision === "unavailable") assert.match(stdout, /npm install -g pnpm.*pnpm install/s);
    else assert.doesNotMatch(stdout, /npm install -g/);
    assert.match(stdout, /created.*cd .*app.*pnpm install.*setup-matt-pocock-skills/is);
  });
}

test("Ctrl+C during transfer still reports a competing file and warns about the partial copy", async (t) => {
  const { cwd, bin, starter, tmp, start } = fixture(t);
  providePnpm(bin);
  const app = join(cwd, "app");
  for (let i = 0; i < 500; i++) writeFileSync(join(starter, `file-${i}`), "contents");
  const { child, done } = start(["app"]);
  child.stdin.end("y");
  await t.waitFor(() => assert.ok(readdirSync(app).length), { interval: 1, timeout: 5000 });
  writeFileSync(join(app, "package.json"), "mine", { flag: "wx" });
  child.kill("SIGINT");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 1, stderr);
  assert.match(stderr, /EEXIST.*package\.json/i);
  assert.match(stderr, /partial copy/i);
  assert.doesNotMatch(stderr, /cancel/i);
  assert.doesNotMatch(stdout, /Running pnpm|created in/);
  assert.equal(readFileSync(join(app, "package.json"), "utf8"), "mine");
  assert.deepEqual(readdirSync(tmp), []);
});
