import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fixture } from "./fixture.js";
import { multipleStarters } from "./multiple-starters.js";
import { providePnpm } from "./pnpm.js";

test("Enter accepts my-app as the default Destination and the sole Starter is automatic", async (t) => {
  const { cwd, start } = fixture(t);
  const { child, done } = start();
  child.stdin.end("\r");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.match(stdout, /create project[\s\S]*destination/i);
  assert.match(stdout, /my-app/);
  assert.doesNotMatch(stdout, /choose a starter/i);
  assert.ok(existsSync(join(cwd, "my-app/package.json")));
});

test("cancelling the Destination question exits before download or writes", async (t) => {
  const { cwd, requests, start } = fixture(t);
  const { child, done } = start();
  child.stdin.end("\x03");
  const { status, stderr } = await done;
  assert.equal(status, 130, stderr);
  assert.match(stderr, /cancel/i);
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(cwd), []);
});

test("an explicit empty argument cannot accidentally scaffold into the current directory", async (t) => {
  const { cwd, requests, run } = fixture(t);
  const { status, stderr } = await run("");
  assert.equal(status, 1, stderr);
  assert.match(stderr, /destination/i);
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(cwd), []);
});

test("a Destination argument goes straight to Starter selection and Down chooses the second Starter", async (t) => {
  const { root, cwd, start, requests } = fixture(t);
  const { child, done } = start(["app"], { cli: multipleStarters(root) });
  child.stdin.end("\x1b[B\r");
  const { status, stdout, stderr } = await done;
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /Destination directory/i);
  assert.match(stdout, /Fullstack TypeScript/);
  assert.match(stdout, /Minimal JS/);
  assert.match(stdout, /A small JavaScript app/);
  assert.equal(
    readFileSync(requests, "utf8").trim(),
    "https://codeload.github.com/example/minimal/tar.gz/HEAD",
  );
  assert.ok(existsSync(join(cwd, "app/package.json")));
});

test("cancelling Starter selection exits before download or writes", async (t) => {
  const { root, cwd, start, requests } = fixture(t);
  const { child, done } = start(["app"], { cli: multipleStarters(root) });
  child.stdin.end("\x03");
  const { status, stderr } = await done;
  assert.equal(status, 130, stderr);
  assert.match(stderr, /cancel/i);
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(cwd), []);
});

test("the Destination prompt accepts dot, nested relative paths and absolute paths", async (t) => {
  const { cwd, start } = fixture(t);
  for (const path of [".", "nested/my project", join(cwd, "another")]) {
    const { child, done } = start();
    child.stdin.end(path + "\r");
    const { status, stderr } = await done;
    assert.equal(status, 0, stderr);
    assert.ok(existsSync(resolve(cwd, path, "package.json")));
  }
});

test("a nonempty Destination entered at the prompt is protected before download", async (t) => {
  const { cwd, start, requests } = fixture(t);
  writeFileSync(join(cwd, ".env"), "keep");
  const { child, done } = start();
  child.stdin.end(".\r");
  const { status, stderr } = await done;
  assert.equal(status, 1, stderr);
  assert.match(stderr, /empty directory/i);
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(cwd), [".env"]);
  assert.equal(readFileSync(join(cwd, ".env"), "utf8"), "keep");
});

async function answerWizard(t, installationAnswer) {
  const { root, cwd, bin, start, requests, tmp } = fixture(t);
  providePnpm(bin);
  const { child, done } = start([], { cli: multipleStarters(root) });
  const prompts = [
    { question: /Destination directory/i, keys: "app\r" },
    { question: /Choose a starter/i, keys: "\x1b[B\r" },
    { question: /Install dependencies.*\?/i, keys: installationAnswer },
  ];

  let output = "";
  for await (const chunk of child.stdout) {
    output += chunk;
    if (!prompts[0]?.question.test(output)) continue;
    assert.equal(existsSync(requests), false);
    assert.deepEqual(readdirSync(cwd), []);
    assert.deepEqual(readdirSync(tmp), []);
    child.stdin.write(prompts.shift().keys);
    if (!prompts.length) child.stdin.end();
    output = "";
  }
  assert.equal(prompts.length, 0, "Expected all three questions in order");
  return { cwd, requests, ...(await done) };
}

test("the wizard installs the selected Starter after the final answer", async (t) => {
  const { cwd, requests, status, stderr } = await answerWizard(t, "\r");
  assert.equal(status, 0, stderr);
  assert.equal(
    readFileSync(requests, "utf8").trim(),
    "https://codeload.github.com/example/minimal/tar.gz/HEAD",
  );
  assert.ok(existsSync(join(cwd, "app/pnpm-lock.yaml")));
});

test("cancelling installation after choosing a Starter leaves the Destination untouched", async (t) => {
  const { cwd, requests, status, stderr } = await answerWizard(t, "\x03");
  assert.equal(status, 130, stderr);
  assert.match(stderr, /cancel/i);
  assert.equal(existsSync(requests), false);
  assert.deepEqual(readdirSync(cwd), []);
});
