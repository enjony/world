import { createServer } from "vite";
import { startBackend } from "../backend-service";
import { configFile } from "./config";

const server = await createServer({ configFile });
const stop = await startBackend();
try {
  await server.listen();
  server.printUrls();
} catch (error) {
  await server.close();
  await stop();
  throw error;
}

for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => Promise.all([server.close(), stop()]));
