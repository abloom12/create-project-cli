import { starters } from "../dist/starters.js";

// Keep the shipped Fullstack Starter in both fixtures, regardless of registry order.
const fullstack = starters.find(
  (starter) => starter.repository === "abloom12/fullstack-ts-starter",
);
if (!fullstack) throw new Error("Missing Fullstack TypeScript Starter");
starters.splice(0, starters.length, fullstack);
if (process.env.MULTIPLE_STARTERS === "yes") {
  starters.push({
    name: "Minimal JS",
    description: "A small JavaScript app",
    repository: "example/minimal",
    exclusions: [],
    nextSteps: ["change-directory", "install"],
  });
}
