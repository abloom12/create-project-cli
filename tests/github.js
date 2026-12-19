import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.FIXTURE;
globalThis.fetch = async (url, { signal } = {}) => {
  appendFileSync(join(root, "requests"), url + "\n");
  if (process.env.DOWNLOAD === "concurrent") writeFileSync("new-file", "mine");
  if (process.env.DOWNLOAD === "failed") return new Response(null, { status: 503 });
  if (process.env.DOWNLOAD === "interrupt")
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([31, 139]));
          const timeout = setTimeout(() => controller.error(new Error("No abort")), 2000);
          signal?.addEventListener("abort", () => {
            clearTimeout(timeout);
            controller.error(signal.reason);
          });
          setImmediate(() => process.kill(process.pid, "SIGINT"));
        },
      }),
    );
  return new Response(readFileSync(join(root, "starter.tar.gz")));
};
