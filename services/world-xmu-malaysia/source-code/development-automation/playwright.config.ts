import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const baseURL = "http://127.0.0.1:5332";
const scratch = mkdtempSync(join(tmpdir(), "world-malaysia-"));
export default defineConfig({
  testDir: "../frontend-web-ux/tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  timeout: 85000,
  expect: { timeout: 11000 },
  outputDir: join(scratch, "results"),
  use: {
    baseURL,
    channel: "chrome",
    screenshot: "only-on-failure",
    launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] },
  },
  webServer: {
    command: "bun run start",
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    url: baseURL + "/api/health",
    env: {
      HOST: "127.0.0.1",
      PORT: "5332",
      WORLD_XMU_DATA_DIRECTORY: join(scratch, "siming"),
      WORLD_XMU_MALAYSIA_DATA_DIRECTORY: join(scratch, "malaysia"),
    },
    reuseExistingServer: false,
  },
});
