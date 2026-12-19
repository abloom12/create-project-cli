export type Starter = {
  name: string;
  description: string;
  repository: string;
  exclusions: string[];
  nextSteps: ("change-directory" | "install" | "connect-github" | "agent-setup")[];
};

export const starters: Starter[] = [
  {
    name: "Fullstack TypeScript",
    description: "A TypeScript workspace with shared agent instructions and skills",
    repository: "abloom12/fullstack-ts-starter",
    exclusions: ["docs/agents/issue-tracker.md"],
    nextSteps: ["change-directory", "install", "connect-github", "agent-setup"],
  },
];
