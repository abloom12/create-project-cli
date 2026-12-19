import { resolve } from "node:path";
import { starters } from "./starters.js";

export async function chooseProject(destination?: string) {
  if (!destination) throw new Error("Specify a destination.");
  const starter = starters[0];
  if (!starter) throw new Error("No starters available.");
  return { destination: resolve(destination), starter };
}

export async function withProgress(name: string, task: () => Promise<void>) {
  console.log("Preparing", name);
  await task();
}
