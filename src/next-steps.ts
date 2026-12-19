import { statSync } from "node:fs";
import { styleText } from "node:util";
import type { Starter } from "./starters.js";
import type { Outcome } from "./install.js";

function isCurrentDirectory(destination: string) {
  const current = statSync(".", { bigint: true });
  const project = statSync(destination, { bigint: true });
  return current.dev === project.dev && current.ino === project.ino;
}

function installationStep(outcome: Outcome) {
  switch (outcome) {
    case "installed":
      return;
    case "unavailable":
      return "pnpm was not found. Install it first, then install dependencies.\n  npm install -g pnpm\n  pnpm install";
    case "deferred":
    case "declined":
      return "Install dependencies when ready.\n  pnpm install";
    case "failed":
    case "interrupted":
      return "Retry dependency installation.\n  pnpm install";
  }
}

export function showNextSteps(destination: string, starter: Starter, outcome: Outcome) {
  console.log(`${starter.name} created in ${destination}.`);
  if (outcome === "failed" || outcome === "interrupted") {
    console.log(styleText("yellow", `Dependency installation ${outcome}.`));
    process.exitCode = outcome === "failed" ? 1 : 130;
  }

  const instructions = {
    "change-directory": isCurrentDirectory(destination)
      ? undefined
      : "  cd '" + destination.replaceAll("'", "'\\''") + "'",
    install: installationStep(outcome),
    "connect-github": `If needed, create an empty GitHub repository and run git init locally.
To add a missing remote, replace OWNER and REPO in the command below.
  git remote add origin https://github.com/OWNER/REPO.git`,
    "agent-setup": `In your coding agent, run setup-matt-pocock-skills.
Choose GitHub Issues for this repository to create
docs/agents/issue-tracker.md.`,
  };
  const steps = starter.nextSteps.map((step) => instructions[step]).filter(Boolean);
  if (steps.length) {
    console.log("\n" + styleText(["bold", "cyan"], "Next steps"));
    console.log(steps.join("\n\n"));
  }
}
