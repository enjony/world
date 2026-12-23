import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { createApp, version } from "../index";

const url = "http://127.0.0.1:3026";
const dir = await mkdtemp(join(tmpdir(), "malaysia-api-"));
const app = await createApp(dir);
const get = (path: string, options?: RequestInit) => app(new Request(url + path, options));

beforeAll(async () => {
  await mkdir(join(dir, "assets"));
  await writeFile(join(dir, "index.html"), "Malaysia");
  await writeFile(join(dir, "whitebox.html"), "Whitebox");
  await writeFile(join(dir, "sandbox.html"), "Sandbox");
  const file = join(dir, "assets/model-a12b34c5.glb");
  await writeFile(file, "model");
  await writeFile(file + ".br", brotliCompressSync(Buffer.from("model")));
  await writeFile(file + ".gz", Bun.gzipSync(Buffer.from("model")));
});
afterAll(async () => rm(dir, { recursive: true, force: true }));

test("Malaysia API identity, version, and API-only mode", async () => {
  const api = await createApp();
  const health = await api(new Request(url + "/api/health"));
  expect(await health.json()).toEqual({
    service: "world-xmu-malaysia",
    status: "ok",
    campus: 377510,
  });
  expect(health.headers.get("cache-control")).toBe("no-store");
  const v = await (await get("/api/version")).json();
  expect(v.service).toBe("world-xmu-malaysia");
  expect(v.commitId).toBe("local");
  expect((await api(new Request(url + "/"))).status).toBe(404);
  expect((await get("/api/save", { method: "POST" })).status).toBe(405);
  expect((await get("/api/save")).status).toBe(404);
});
test("release data is validated and exposes only supported fields", async () => {
  const info = {
    version: "1.2.3",
    commitId: "c9872",
    buildTime: "2026-12-22",
    githubLink: "https://github.com/leikunx/world",
  };
  const file = join(dir, "version.json");
  await writeFile(file, JSON.stringify({ ...info, extra: 17 }));
  expect(await version(file)).toEqual(info);
  await writeFile(file, "{}");
  await expect(version(file)).rejects.toThrow(/version/);
});
test("walk and sky modes serve the right revalidated page. Unknown assets are 404", async () => {
  for (const [path, body] of [
    ["/", "Malaysia"],
    ["/?place=LY3", "Malaysia"],
    ["/sky-view", "Whitebox"],
    ["/sky-view?mode=whitebox", "Whitebox"],
    ["/sky-view?mode=invalid", "Whitebox"],
    ["/sky-view?mode=sandbox&zoom=1", "Sandbox"],
  ] as const) {
    const response = await get(path);
    expect(await response.text()).toBe(body);
    expect(response.headers.get("cache-control")).toBe("no-cache");
  }
  const index = await get("/index.html?place=A3");
  expect(index.status).toBe(308);
  expect(index.headers.get("Location")).toBe("/?place=A3");
  for (const path of ["/whitebox.html", "/sandbox.html"])
    expect((await get(path)).status).toBe(404);
  for (const path of ["/campus", "/campus.html", "/sky-view/"]) {
    const suffix = "?mode=sandbox&zoom=1&site=%E6%A0%A1%E9%97%A8";
    const res = await get(path + suffix);
    expect(res.status).toBe(308);
    expect(res.headers.get("Location")).toBe("/sky-view" + suffix);
  }
  for (const path of [
    "/assets/missing.glb",
    "/missing",
    "/sky-view-other",
    "/sky-view/asset",
    "/data/survey/grid.json",
    "/assets/model-a12b34c5.glb.br",
  ])
    expect((await get(path)).status).toBe(404);
});
test("MIME, compression negotiation, and long caching survive GLB requests", async () => {
  for (const [accept, expected] of [
    ["br,gzip", "br"],
    ["br;q=0, gzip", "gzip"],
    ["gzip;q=0", ""],
  ] as const) {
    const response = await get("/assets/model-a12b34c5.glb", {
      headers: { "accept-encoding": accept },
    });
    expect(response.headers.get("content-type")).toBe("model/gltf-binary");
    expect(response.headers.get("vary")).toBe("Accept-Encoding");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(response.headers.get("content-encoding") ?? "").toBe(expected);
  }
});
