import { appendFileSync, cpSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "../package.json" with { type: "json" };

// Run a disposable copy of the shipped CLI with one more registry entry.
export function multipleStarters(root) {
  const project = new URL("../", import.meta.url);
  cpSync(new URL("dist", project), join(root, "dist"), { recursive: true });
  cpSync(new URL("package.json", project), join(root, "package.json"));
  symlinkSync(fileURLToPath(new URL("node_modules", project)), join(root, "node_modules"));
  appendFileSync(
    join(root, "dist/starters.js"),
    `
starters.push({
  name: "Minimal JS",
  description: "A small JavaScript app",
  repository: "example/minimal",
  exclusions: [],
  nextSteps: ["change-directory", "install"],
});
`,
  );
  return join(root, pkg.bin["create-project-cli"]);
}
