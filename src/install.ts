import { confirm, isCancel } from "@clack/prompts";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, resolve } from "node:path";

type Decision = { kind: "accepted"; pnpm: string } | "declined" | "unavailable";
export type Outcome =
  | "installed"
  | "deferred"
  | "declined"
  | "unavailable"
  | "failed"
  | "interrupted";

export async function chooseInstallation(): Promise<Decision | undefined> {
  const pnpm = process.env.PATH?.split(delimiter)
    .map((directory) => resolve(directory, "pnpm"))
    .find((path) => {
      try {
        accessSync(path, constants.X_OK);
        return statSync(path).isFile();
      } catch {
        return false;
      }
    });
  if (!pnpm) return "unavailable";
  const answer = await confirm({
    message: "Install dependencies with pnpm?",
    initialValue: true,
  });
  if (isCancel(answer)) return undefined;
  return answer ? { kind: "accepted", pnpm } : "declined";
}

export async function install(destination: string, decision: Decision): Promise<Outcome> {
  if (typeof decision === "string") return decision;
  const child = spawn(decision.pnpm, ["install"], { cwd: destination, stdio: "inherit" });
  const interrupt = (signal: NodeJS.Signals) => child.kill(signal);
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", interrupt);
  try {
    const [status, signal] = await once(child, "close");
    if (
      child.killed ||
      signal === "SIGINT" ||
      signal === "SIGTERM" ||
      status === 130 ||
      status === 143
    )
      return "interrupted";
    return status === 0 ? "installed" : "failed";
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return "failed";
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", interrupt);
  }
}
