import { chooseProject, withProgress } from "./wizard.js";
import { checkDestination, scaffold } from "./scaffold.js";
import { chooseInstallation, install } from "./install.js";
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
    const abort = () => controller.abort();
    process.on("SIGINT", abort);
    process.on("SIGTERM", abort);
    try {
        await withProgress(starter.name, () => scaffold(destination, starter, controller.signal));
    }
    catch (error) {
        if (controller.signal.aborted)
            return cancel();
        throw error;
    }
    finally {
        process.off("SIGINT", abort);
        process.off("SIGTERM", abort);
    }
    if (controller.signal.aborted) {
        process.exitCode = 130;
        const outcome = typeof decision === "string" ? decision : "deferred";
        return showNextSteps(destination, starter, outcome);
    }
    const outcome = await install(destination, decision);
    showNextSteps(destination, starter, outcome);
}
