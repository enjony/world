import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { startBackend } from "../index";

test("production serves only the health and version APIs", async () => {
  const server = await startBackend(undefined, 0, true);
  try {
    for (const path of [
      "/",
      "/campus",
      "/sky_view",
      "/sky_view?mode=sandsandbox",
      "/sky-view",
      "/campus.js",
      "/campus.glb",
    ])
      expect((await fetch(new URL(path, server.url))).status).toBe(404);
    const health = await fetch(new URL("/api/health", server.url));
    expect(health.status).toBe(200);
    const version = await fetch(new URL("/api/version", server.url));
    expect(version.headers.get("cache-control")).toBe("no-store");
    expect(await version.json()).toMatchObject({ service: "world-xmu-xiangan", commitId: "local" });
    expect((await fetch(new URL("/api/missing", server.url))).status).toBe(404);
    expect(await health.json()).toEqual({
      service: "world-xmu-xiangan",
      campus: 377508,
      status: "ok",
    });
  } finally {
    await server.stop(true);
  }
});

test("serves the campus page and health endpoint", async () => {
  const server = await startBackend(resolve(import.meta.dir, "../../frontend-web-ux"), 0);
  try {
    const request = (path: string) => fetch(new URL(path, server.url));
    expect(await (await request("/api/health")).json()).toEqual({
      service: "world-xmu-xiangan",
      campus: 377508,
      status: "ok",
    });
    expect(await (await request("/")).text()).toContain("厦门大学翔安校区");
    const shell = await (await request("/")).text();
    for (const path of [
      "/campus",
      "/sky-view?mode=sandbox",
      "/sky_view",
      "/sky_view?mode=sandsandbox",
    ])
      expect(await (await request(path)).text()).toBe(shell);
    const alias = await fetch(new URL("/sky_view/?mode=sandsandbox&place=gate", server.url), {
      redirect: "manual",
    });
    expect(alias.status).toBe(308);
    expect(alias.headers.get("location")).toBe("/sky_view?mode=sandsandbox&place=gate");
    expect((await request("/package.json")).status).toBe(404);
    expect((await fetch(server.url, { method: "POST" })).status).toBe(405);
  } finally {
    await server.stop(true);
  }
});
