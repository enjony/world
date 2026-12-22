import { captureVersion } from "./version";
import { resolve } from "node:path";
import { openSaves } from "./store";
import { createApp } from "./app";
import { openIssues } from "./issues";
import { submissionBytes } from "./issue-images";

const root = process.env.SERVICE_ROOT ?? resolve(import.meta.dir, "../..");
export async function startBackend() {
  const version = await captureVersion();
  const directory = process.env.WORLD_XMU_DATA_DIRECTORY ?? resolve(root, "not-code/runtime");
  const store = openSaves(directory);
  const issues = openIssues(directory);

  const server = Bun.serve({
    hostname: process.env.HOST ?? "127.0.0.1",
    port: Number(process.env.PORT ?? 3022),
    maxRequestBodySize: submissionBytes,
    fetch: createApp(store, version, issues),
  });
  console.log("world-xmu · Bun " + Bun.version + " · " + server.url);
  return async () => {
    await server.stop(true);
    store.close();
    issues.close();
  };
}

if (import.meta.main) {
  process.title = "world-xmu";
  const stop = await startBackend();
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, stop);
}
