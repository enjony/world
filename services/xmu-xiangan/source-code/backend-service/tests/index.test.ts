import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { startBackend } from "../index";

test("production serves only the health API", async () => {
  const server = startBackend(undefined, 0, true);
  try {
    for (const path of ["/", "/campus", "/campus.js", "/campus.glb"])
      expect((await fetch(new URL(path, server.url))).status).toBe(404);
    const health = await fetch(new URL("/api/health", server.url));
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ service: "xmu-xiangan", status: "ok" });
  } finally {
    await server.stop(true);
  }
});

test("serves the campus page and health endpoint", async () => {
  const server = startBackend(resolve(import.meta.dir, "../../frontend-web-ux"), 0);
  try {
    const request = (path: string) => fetch(new URL(path, server.url));
    expect(await (await request("/api/health")).json()).toEqual({
      service: "xmu-xiangan",
      status: "ok",
    });
    expect(await (await request("/")).text()).toContain("厦门大学翔安校区");
    expect((await request("/package.json")).status).toBe(404);
    expect((await fetch(server.url, { method: "POST" })).status).toBe(405);
  } finally {
    await server.stop(true);
  }
});
