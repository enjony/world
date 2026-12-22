import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const baseURL = "http://127.0.0.1:5336";
const scratch = mkdtempSync(join(tmpdir(), "world-changsha-"));
export default defineConfig({
  testDir: "../frontend-web-ux/tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: { baseURL, channel: "chrome", screenshot: "only-on-failure" },
  webServer: {
    command: "bun run start",
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    url: baseURL + "/api/health",
    env: {
      HOST: "127.0.0.1",
      PORT: "5336",
      WORLD_XMU_DATA_DIRECTORY: join(scratch, "isolated"),
      WORLD_CHANGSHA_DATA_DIRECTORY: join(scratch, "changsha"),
    },
    reuseExistingServer: false,
  },
});
