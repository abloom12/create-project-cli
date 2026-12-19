import { confirm, isCancel } from "@clack/prompts";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, resolve } from "node:path";
import { withSignalHandlers } from "./signals.js";
import { errorMessage } from "./error-message.js";
export async function chooseInstallation() {
    const pnpm = process.env.PATH?.split(delimiter)
        .map((directory) => resolve(directory, "pnpm"))
        .find((path) => {
        try {
            accessSync(path, constants.X_OK);
            return statSync(path).isFile();
        }
        catch {
            return false;
        }
    });
    if (!pnpm)
        return "unavailable";
    const answer = await confirm({
        message: "Install dependencies with pnpm?",
        initialValue: true,
    });
    if (isCancel(answer))
        return undefined;
    return answer ? { kind: "accepted", pnpm } : "declined";
}
export async function install(destination, decision, signal) {
    if (typeof decision === "string")
        return decision;
    if (signal.aborted)
        return "deferred";
    let child;
    const interrupt = (signal) => child?.kill(signal);
    try {
        return await withSignalHandlers(interrupt, async () => {
            child = spawn(decision.pnpm, ["install"], { cwd: destination, stdio: "inherit" });
            const [status, exitSignal] = await once(child, "close");
            if (child.killed ||
                exitSignal === "SIGINT" ||
                exitSignal === "SIGTERM" ||
                status === 130 ||
                status === 143)
                return "interrupted";
            return status === 0 ? "installed" : "failed";
        });
    }
    catch (error) {
        console.error(errorMessage(error));
        return "failed";
    }
}
