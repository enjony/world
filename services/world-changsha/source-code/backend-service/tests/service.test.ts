import { afterAll, expect, test } from "bun:test";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { createApp, version } from "../index";

const temp = await mkdtemp(join(tmpdir(), "changsha-api-"));
afterAll(() => rm(temp, { recursive: true, force: true }));
const request = (path: string, options?: RequestInit) =>
  new Request("http://localhost" + path, options);
test("API only owns Changsha identity, build metadata and health", async () => {
  const file = join(temp, "version.json");
  await Bun.write(file, "{}");
  await expect(version(file)).rejects.toThrow("Missing release");
  const details = {
    version: "1.2.3",
    commitId: "sample",
    buildTime: "test",
    githubLink: "https://example.org/sample",
  };
  await Bun.write(file, JSON.stringify({ ...details, extra: "ignored" }));
  const api = await createApp(undefined, file);
  expect(await (await api(request("/api/version"))).json()).toEqual({
    service: "world-changsha",
    ...details,
  });
  const health = await api(request("/api/health"));
  expect(health.headers.get("cache-control")).toBe("no-store");
  expect(await health.json()).toEqual({
    service: "world-changsha",
    city: "长沙",
    status: "ok",
  });
  expect((await api(request("/"))).status).toBe(404);
  expect((await api(request("/api/save"))).status).toBe(404);
  const write = await api(request("/api/save", { method: "POST" }));
  expect(write.status).toBe(405);
  expect(write.headers.get("allow")).toBe("GET, HEAD");
});

test("game, map routes, sidecars and immutable caching agree with the local build", async () => {
  const original = Buffer.from("map".repeat(151));
  await mkdir(join(temp, "assets"));
  await Bun.write(join(temp, "index.html"), "Changsha");
  const name = "/assets/hall-123_abCD.bin";
  await Bun.write(temp + name, original);
  await Bun.write(temp + name + ".gz", gzipSync(original));
  await Bun.write(temp + name + ".br", brotliCompressSync(original));
  await Bun.write(join(temp, "white.html"), "Sky view");
  const app = await createApp(temp);
  for (const path of [
    "/sky-view",
    "/sky-view?mode=whitebox",
    "/sky-view?mode=sandbox",
    "/white.html",
  ]) {
    const response = await app(request(path));
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(await response.text()).toBe("Sky view");
  }
  expect((await app(request("/sky-view/missing"))).status).toBe(404);
  for (const path of ["/", "/index.html", "/map", "/map.html?mode=sandbox"]) {
    const response = await app(request(path));
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(await response.text()).toBe("Changsha");
  }
  for (const [accept, encoding] of [
    ["gzip, br", "br"],
    ["br; q=0, gzip", "gzip"],
    ["gzip;q=0,br;q=0", null],
    ["identity", null],
  ] as const) {
    const response = await app(request(name, { headers: { "Accept-Encoding": accept } }));
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(response.headers.get("content-encoding")).toBe(encoding);
    expect(response.headers.get("vary")).toBe("Accept-Encoding");
    const expected =
      encoding === "br"
        ? brotliCompressSync(original)
        : encoding === "gzip"
          ? gzipSync(original)
          : original;
    expect(Buffer.from(await response.arrayBuffer()).equals(expected)).toBe(true);
  }
  for (const path of [
    "/missing",
    "/assets/nothing.bin",
    name + ".gz",
    "/version.json",
    "/api/not-found",
    "/tests/inspect.html",
  ]) {
    expect((await app(request(path))).status).toBe(404);
  }
});
