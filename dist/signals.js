export async function withSignalHandlers(handle, task) {
    process.on("SIGINT", handle);
    process.on("SIGTERM", handle);
    try {
        return await task();
    }
    finally {
        process.off("SIGINT", handle);
        process.off("SIGTERM", handle);
    }
}
