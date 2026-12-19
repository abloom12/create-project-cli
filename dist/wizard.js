import { resolve } from "node:path";
import { styleText } from "node:util";
import { intro, isCancel, select, spinner, text } from "@clack/prompts";
import { starters } from "./starters.js";
export async function chooseProject(argument) {
    intro(styleText(["bold", "cyan"], "Create project"));
    const destination = argument ??
        (await text({
            message: "Destination directory",
            placeholder: "my-app",
            defaultValue: "my-app",
        }));
    if (isCancel(destination))
        return;
    if (!destination)
        throw new Error("Specify a destination.");
    const starter = starters.length > 1
        ? await select({
            message: "Choose a starter",
            options: starters.map((value) => ({
                value,
                label: value.name,
                hint: value.description,
            })),
        })
        : starters[0];
    if (isCancel(starter))
        return;
    if (!starter)
        throw new Error("No starters available.");
    return { destination: resolve(destination), starter };
}
export async function withProgress(name, task) {
    // Animated Clack spinners intercept Ctrl+C and exit before download cleanup.
    const progress = spinner({ accessible: true, cancelMessage: "Cleaning up…" });
    progress.start(styleText("cyan", `Preparing ${name}…`));
    try {
        await task();
        progress.stop(styleText("green", "Scaffolding complete."));
    }
    catch (error) {
        progress.error("Scaffolding stopped.");
        throw error;
    }
}
