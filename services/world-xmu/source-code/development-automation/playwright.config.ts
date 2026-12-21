import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const baseURL = "http://127.0.0.1:5328";
export default defineConfig({
  testDir: "../frontend-web-ux/tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: { baseURL, channel: "chrome", screenshot: "only-on-failure" },
  webServer: {
    command: "bun run dev",
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    url: baseURL,
    env: {
      VITE_PORT: "5328",
      PORT: "3138",
      WORLD_XMU_DATA_DIRECTORY: mkdtempSync(join(tmpdir(), "xmu-playwright-")),
    },
    reuseExistingServer: false,
  },
});
