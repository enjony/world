import { createServer } from "vite";
import { startBackend } from "../backend-service";
import { options } from "./config";
const api = await startBackend(true);
const server = await createServer(options);
try {
  await server.listen();
  server.printUrls();
} catch (error) {
  await api.stop(true);
  await server.close();
  throw error;
}
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, async () => {
    await server.close();
    await api.stop(true);
  });
