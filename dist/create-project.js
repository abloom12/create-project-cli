import { chooseProject, withProgress } from "./wizard.js";
import { checkDestination, scaffold } from "./scaffold.js";
import { chooseInstallation, install } from "./install.js";
import { withSignalHandlers } from "./signals.js";
import { showNextSteps } from "./next-steps.js";
function cancel() {
    console.error("Cancelled.");
    process.exitCode = 130;
}
export async function createProject(argument) {
    const project = await chooseProject(argument);
    if (!project)
        return cancel();
    const { destination, starter } = project;
    checkDestination(destination);
    const decision = await chooseInstallation();
    if (!decision)
        return cancel();
    const controller = new AbortController();
    const { signal } = controller;
    try {
        await withSignalHandlers(() => controller.abort(), () => withProgress(starter.name, () => scaffold(destination, starter, signal)));
    }
    catch (error) {
        if (signal.aborted && error instanceof Error && error.name === "AbortError")
            return cancel();
        throw error;
    }
    if (signal.aborted)
        process.exitCode = 130;
    const outcome = await install(destination, decision, signal);
    showNextSteps(destination, starter, outcome);
}
