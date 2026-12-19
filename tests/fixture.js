import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "../package.json" with { type: "json" };

const entry = fileURLToPath(new URL("../" + pkg.bin["create-project-cli"], import.meta.url));

export function fixture(t, { multipleStarters = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "create-project-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function directory(name) {
    const path = join(root, name);
    mkdirSync(path);
    return path;
  }
  const cwd = directory("work");
  const starter = directory("starter");
  const tmp = directory("tmp");
  const bin = directory("bin");
  const requests = join(root, "requests");
  writeFileSync(join(starter, "package.json"), '{"name":"original"}');

  function start(args = [], { env, preload } = {}) {
    execFileSync("tar", ["-czf", "starter.tar.gz", "starter"], {
      cwd: root,
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    const child = spawn(
      process.execPath,
      [
        "--import",
        new URL("./github.js", import.meta.url).href,
        "--import",
        new URL("./registry.js", import.meta.url).href,
        ...(preload ? ["--import", new URL(preload, import.meta.url).href] : []),
        entry,
        ...args,
      ],
      {
        cwd,
        timeout: 10000,
        killSignal: "SIGKILL",
        env: {
          ...process.env,
          TMPDIR: tmp,
          XDG_CACHE_HOME: tmp,
          PATH: bin,
          DOWNLOAD: "",
          FIXTURE: root,
          MULTIPLE_STARTERS: multipleStarters ? "yes" : "no",
          ...env,
        },
      },
    );
    let stdout = "",
      stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
    const done = once(child, "close").then(([status, signal]) => ({
      status,
      signal,
      stdout,
      stderr,
    }));
    return { child, done };
  }

  return { root, cwd, starter, tmp, bin, requests, start, run: (...args) => start(args).done };
}
