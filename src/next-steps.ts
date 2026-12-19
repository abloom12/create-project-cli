import type { Starter } from "./starters.js";
import type { Outcome } from "./install.js";

export function showNextSteps(destination: string, starter: Starter, _outcome: Outcome) {
  console.log(`${starter.name} created in ${destination}.`);
}
