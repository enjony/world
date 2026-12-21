import { test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApp } from "../app";
import { openSaves } from "../store";

test("Bun handles the health, version and save APIs without a client directory", async () => {
  const dir = mkdtempSync(join(tmpdir(), "world-api-"));
  const store = openSaves(dir);
  const version = { commitId: "local-preview" };
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: createApp(store, version) });
  const request = (path: string, method = "GET") => fetch(new URL(path, server.url), { method });
  try {
    for (const path of [
      "/",
      "/index.html",
      "/404.html",
      "/campus.html",
      "/assets/watersports.glb",
      "/favicon.svg",
      "/api/",
      "/api/other",
      "/version.json",
    ]) {
      const res = await request(path);
      expect(res.status).toBe(404);
      expect(res.headers.get("content-type")).toStartWith("application/json");
      expect(await res.json()).toEqual({ error: "Not found" });
    }
    for (const [url, data] of [
      ["/api/health", { service: "world-xmu", status: "ok" }],
      ["/api/version", version],
    ] as const) {
      const response = await request(url);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual(data);
      const head = await request(url, "HEAD");
      expect(head.status).toEqual(200);
      expect(await head.text()).toBe("");
      expect((await request(url, "POST")).status).toEqual(405);
    }
    expect(await (await request("/api/save")).json()).toEqual({ revision: 0, state: null });
  } finally {
    await server.stop(true);
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
