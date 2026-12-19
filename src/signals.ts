export async function withSignalHandlers<T>(
  handle: (signal: NodeJS.Signals) => void,
  task: () => Promise<T>,
): Promise<T> {
  process.on("SIGINT", handle);
  process.on("SIGTERM", handle);
  try {
    return await task();
  } finally {
    process.off("SIGINT", handle);
    process.off("SIGTERM", handle);
  }
}
