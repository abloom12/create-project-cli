import type { Starter } from "./starters.js";
import type { Outcome } from "./install.js";

export function showNextSteps(destination: string, starter: Starter, outcome: Outcome) {
  console.log(`${starter.name} created in ${destination}.`);
  if (outcome === "failed" || outcome === "interrupted") {
    console.log(`Dependency installation ${outcome}. Retry with pnpm install in the project.`);
    process.exitCode = outcome === "failed" ? 1 : 130;
  }
  if (outcome === "declined") console.log("Run pnpm install in the project when ready.");
  if (outcome === "unavailable") {
    console.log(
      "pnpm was not found. Install it with npm install -g pnpm, then run pnpm install in the project.",
    );
  }
}
