import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { cityContents } from "../package-city";
import { buildPlan, root } from "../inventory";

const revision = "a".repeat(40);
const scratch: string[] = [];
afterEach(() => {
  for (const path of scratch.splice(0)) rmSync(path, { recursive: true, force: true });
});

for (const [name, port] of [
  ["world-suzhou", 3032],
  ["world-changsha", 3030],
] as const) {
  const host = name + ".leikunx.com";
  const origin = "https://" + host + "/";
  const folder = "services/" + name;
  const client = folder + "/dist/client/";
  const api = folder + "/source-code/backend-service/index.ts";
  test(
    name + " maps the game, atlas and model viewer to static files and only its API to Bun",
    () => {
      const [route] = buildPlan(name);
      expect(route).toMatchObject({
        hostname: host,
        mode: "api",
        port,
        health: "/api/health",
        data: "/var/lib/" + name,
        unit: name + ".service",
        staticRoot: "/srv/world/services/" + name + "/dist/client",
      });
      const site = readFileSync(join(root, "nginx-routing/nginx/sites-available/", host), "utf8");
      expect(site).toContain("root " + route!.staticRoot + ";");
      expect(site).toContain("location = /map { try_files /index.html =404; }");
      expect(site).toContain("location = /sky-view { try_files /white.html =404; }");
      expect(site).toContain("location = /sky-view/ { return 308 /sky-view$is_args$args; }");
      expect(site).toContain("location = /white.html { try_files $uri =404; }");
      expect(site).toContain("location ^~ /api/");
      expect(site.match(/proxy_pass /g)).toHaveLength(1);
      expect(site).toContain("location / { return 404; }");
      expect(site).toContain("gzip off;");
      expect(site).toContain("max-age=31536000, immutable");
      expect(site).not.toContain("mingde");
    },
  );

  test(name + " keeps both entry points, lazy modules and verified model pieces only", () => {
    const dir = mkdtempSync(join(tmpdir(), "city-archive-"));
    scratch.push(dir);
    function put(path: string, data: Buffer | string) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, data);
    }
    function compress(path: string, data: string) {
      put(path, data);
      put(path + ".br", brotliCompressSync(data));
      put(path + ".gz", gzipSync(data));
    }
    for (const file of [
      "nginx-routing/production.json",
      "nginx-routing/nginx/sites-available/" + host,
      "nginx-routing/systemd/" + name + ".service",
      "deployment/scripts/reload-city.sh",
      "deployment/scripts/activate-zhangzhou.sh",
    ])
      put(file, readFileSync(join(root, file)));
    put(folder + "/package.json", JSON.stringify({ name }));
    put(folder + "/.env", "private");
    put(folder + "/not-code/runtime/game.sqlite", "private");
    put(api, 'import { resolve } from "node:path";');
    put(
      client + "index.html",
      '<link rel="canonical" href="' +
        origin +
        '"><script src="/assets/main-12345678.js"></script>',
    );
    const skyPage = `<link rel="canonical" href="${origin}sky-view"><script src="/assets/white-ABCDEFGH.js"></script>`;
    const sitemap = `<loc>${origin}</loc><loc>${origin}sky-view</loc>`;
    put(client + "white.html", skyPage);
    put(client + "robots.txt", origin + "sitemap.xml");
    put(client + "sitemap.xml", sitemap);
    put(client + "favicon.svg", "<svg/>");
    const part =
      "assets/pavilion-" + createHash("sha256").update(name).digest("hex").slice(0, 8) + ".glb";
    compress(client + "assets/main-12345678.js", 'import("./map-ABCDabcd.js")');
    compress(client + "assets/map-ABCDabcd.js", "export {}");
    compress(client + "assets/white-ABCDEFGH.js", 'export default "/' + part + '"');
    compress(client + part, name);
    const collect = () => cityContents(dir, name, revision, 1800000000);
    const files = collect();
    expect(files.size).toBe(24);
    expect(files.has("deploy/activate-" + name + ".sh")).toBe(true);
    expect(files.has("deploy/" + host)).toBe(true);
    expect([...files.keys()].some((file) => /sqlite|\.env|node_modules/.test(file))).toBe(false);
    put(client + "leak.json", "forbidden");
    expect(collect).toThrow(/Unexpected or unreferenced/);
    unlinkSync(join(dir, client + "leak.json"));
    put(client + part + ".gz", gzipSync("changed"));
    expect(collect).toThrow(/encoding/);
    compress(client + part, "changed");
    expect(collect).toThrow(/digest/);
    compress(client + part, name);
    put(client + "favicon.svg", Buffer.alloc(100_000));
    expect(collect).toThrow(/size limit/);
    put(client + "favicon.svg", "<svg/>");
    put(client + "white.html", skyPage.replace("sky-view", "white.html"));
    expect(collect).toThrow(/origin/);
    put(client + "white.html", skyPage);
    put(client + "sitemap.xml", `<loc>${origin}</loc>`);
    expect(collect).toThrow(/origin/);
    put(client + "sitemap.xml", "https://other.example/");
    expect(collect).toThrow(/origin/);
    put(client + "sitemap.xml", sitemap);
    put(api, 'import "./test";');
    expect(collect).toThrow(/API dependency/);
    put("nginx-routing/production.json", '{"services":{}}');
    expect(collect).toThrow(/inventory/);
  });
}

for (const name of ["world-xmu-malaysia", "world-xmu-xiangan"] as const)
  test(name + " validates its entries, ordered parts, previews and WebP", () => {
    const xiangan = name === "world-xmu-xiangan";
    const host = name + ".leikunx.com";
    const origin = "https://" + host + "/";
    const dir = mkdtempSync(join(tmpdir(), name + "-archive-"));
    scratch.push(dir);
    function put(path: string, data: string | Buffer) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, data);
    }
    const folder = "services/" + name + "/";
    const client = folder + "dist/client/";
    function asset(path: string, data: string) {
      put(client + path, data);
      if (!path.endsWith(".webp")) {
        put(client + path + ".br", brotliCompressSync(data));
        put(client + path + ".gz", gzipSync(data));
      }
    }
    for (const path of [
      "nginx-routing/production.json",
      "nginx-routing/nginx/sites-available/" + host,
      "nginx-routing/systemd/" + name + ".service",
      "deployment/scripts/reload-city.sh",
      "deployment/scripts/activate-zhangzhou.sh",
      folder + "package.json",
      folder + "source-code/backend-service/index.ts",
    ])
      put(path, readFileSync(join(root, path)));
    const pages = xiangan
      ? { index: "" }
      : { index: "", whitebox: "sky-view", sandbox: "sky-view?mode=sandbox" };
    for (const [key, path] of Object.entries(pages))
      put(
        client + key + ".html",
        `<link rel="canonical" href="${origin}${path}"><script src="/assets/main-abcdABCD.js"></script>`,
      );
    put(
      client + "sitemap.xml",
      Object.values(pages)
        .map((path) => `<loc>${origin}${path}</loc>`)
        .join(""),
    );
    put(client + "robots.txt", origin + "sitemap.xml");
    put(client + "favicon.svg", "<svg/>");
    asset("assets/main-abcdABCD.js", "export {}");
    const digest = (value: string) => createHash("sha256").update(value).digest("base64url");
    const manifest = (
      xiangan
        ? ["campus.glb", "bench.glb", "palm.webp", "palm.webp"]
        : [
            "architecture.glb",
            "casting.glb",
            "cladding.bin",
            "planting.bin",
            "parcels.bin",
            "palm.webp",
            "palm.webp",
          ]
    ).map((source, i) => {
      const preview = i === (xiangan ? 3 : 6);
      const parts = i === 0 ? ["part-a", "part-b"] : [source + i];
      const urls = parts.map((data, j) => {
        const path =
          "assets/resource-" +
          i +
          "-" +
          j +
          "-" +
          digest(data).slice(0, 8) +
          (source.endsWith(".webp") ? ".webp" : ".bin");
        asset(path, data);
        return path;
      });
      return { name: source, preview, hash: digest(parts.join("")), urls };
    });
    function collect() {
      put(folder + "dist/resources.json", JSON.stringify(manifest));
      return cityContents(dir, name, revision, 1800000000);
    }
    const result = collect();
    expect(result.has("deploy/activate-" + name + ".sh")).toBe(true);
    put(folder + ".env", "private");
    put(folder + "models/campus.blend", "private model");
    expect([...collect().keys()].some((k) => /\.env|\.blend|node_modules/.test(k))).toBe(false);
    expect(result.has("release/dist/resources.json")).toBe(false);
    expect(result.has("release/dist/client/sandbox.html")).toBe(!xiangan);
    manifest[0]!.urls.reverse();
    expect(collect).toThrow(/Resource mismatch/);
    manifest[0]!.urls.reverse();
    unlinkSync(join(dir, client + manifest.at(-1)!.urls[0]!));
    expect(collect).toThrow(/Missing part/);
    asset(manifest.at(-1)!.urls[0]!, xiangan ? "palm.webp3" : "palm.webp6");
    put(client + "sandbox.html", '<link rel="canonical" href="' + origin + 'sky-view">');
    expect(collect).toThrow();
  });
