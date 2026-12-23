import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { zhangzhouContents } from "../package-zhangzhou";
import { writeArchive } from "../release-archive";

const revision = "7".repeat(40);
const epoch = 1_800_000_000;
const name = "world-xmu-zhangzhou";
const host = name + ".leikunx.com";
const service = "services/" + name;
const api = service + "/source-code/backend-service/index.ts";
const client = service + "/dist/client/";
const index = client + "assets/main-abcdefgh.js";
const temporary: string[] = [];

afterEach(() => {
  for (const folder of temporary.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function fixture() {
  const folder = mkdtempSync(join(tmpdir(), "package-zhangzhou-"));
  temporary.push(folder);
  function put(file: string, data: string | Buffer) {
    const path = join(folder, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
  function packed(file: string, data: string) {
    put(file, data);
    put(file + ".gz", gzipSync(data));
    put(file + ".br", brotliCompressSync(data));
  }
  for (const file of [
    "nginx-routing/production.json",
    "nginx-routing/systemd/" + name + ".service",
    "nginx-routing/nginx/sites-available/" + host,
    "deployment/scripts/activate-zhangzhou.sh",
    "deployment/scripts/reload-zhangzhou.sh",
  ])
    put(file, readFileSync(join(import.meta.dir, "../../..", file)));
  put(service + "/package.json", JSON.stringify({ name }));
  put(api, 'import { resolve } from "node:path";');
  put(service + "/not-code/runtime/session.sqlite", "private");
  put(service + "/.env", "private");
  const origin = "https://" + host + "/";
  put(
    client + "index.html",
    '<link rel="canonical" href="' + origin + '"><script src="/assets/main-abcdefgh.js"></script>',
  );
  put(client + "favicon.svg", "<svg/>");
  put(client + "robots.txt", "Sitemap: " + origin + "sitemap.xml");
  put(client + "sitemap.xml", "<loc>" + origin + "</loc>");
  packed(index, 'import("./atlas-12345678.js")');
  packed(client + "assets/atlas-12345678.js", "export {}");
  const records = ["land.bin", "cover.bin", "finishes.bin", "architecture.glb"].map((source) => {
    const sha256 = createHash("sha256").update(source).digest("base64url");
    const file = "assets/" + source.split(".")[0] + "-" + sha256.slice(0, 8) + ".bin";
    packed(client + file, source);
    return { source, parts: [file], sha256, bytes: source.length };
  });
  put(service + "/dist/parts.json", JSON.stringify(records));
  return { folder, put, packed, collect: () => zhangzhouContents(folder, revision, epoch) };
}

test("Zhangzhou release contains only its game, API and activation controls, supports delta archives", async () => {
  const { folder, collect } = fixture();
  const entries = collect();
  expect(entries.size).toBe(29);
  expect(
    [...entries.keys()].some((file) => /\.env|sqlite|parts\.json|node_modules/.test(file)),
  ).toBe(false);
  expect(JSON.parse(entries.get("release/version.json")!().toString()).commitId).toBe(revision);
  const full = await writeArchive(entries, epoch, join(folder, "full"), revision, undefined, name);
  const again = await writeArchive(
    collect(),
    epoch,
    join(folder, "again"),
    revision,
    undefined,
    name,
  );
  expect(full.sha256).toBe(again.sha256);
  expect(basename(full.archive)).toBe(name + "-" + revision + ".tar.gz");
  const delta = await writeArchive(
    entries,
    epoch,
    join(folder, "delta"),
    revision,
    join(folder, service),
    name,
  );
  expect(readFileSync(delta.archive).length).toBeLessThan(readFileSync(full.archive).length);
});

test("Zhangzhou follows the bundled landmark worker and its imports only from reachable code", () => {
  const { packed, collect } = fixture();
  const worker = "assets/landmark-worker-CEXVA7dW.js";
  const url = 'new URL("/' + worker + '",import.meta.url)';
  const start = "new Worker(" + url + ',{type:"module"})';
  packed(client + "assets/atlas-12345678.js", start);
  expect(collect).toThrow(/Missing client worker/);
  packed(client + worker, 'import "./decode-12345678.js"');
  expect(collect).toThrow(/Missing client module/);
  packed(client + "assets/decode-12345678.js", "export {}");
  expect(collect().has("release/dist/client/" + worker)).toBe(true);
  packed(client + "assets/atlas-12345678.js", url);
  expect(collect).toThrow(/Unreferenced client module/);
});

test("Zhangzhou rejects private files, linked API, stale modules, sidecars, origin and inventory", () => {
  const { folder, collect, put, packed } = fixture();
  const remove = (file: string) => unlinkSync(join(folder, file));
  put(client + "player.sqlite", "save");
  expect(collect).toThrow(/Unexpected client file/);
  remove(client + "player.sqlite");
  const stray = client + "assets/stray-ABCDEFGH.js";
  packed(stray, "export {}");
  expect(collect).toThrow(/Unreferenced/);
  for (const suffix of ["", ".br", ".gz"]) remove(stray + suffix);
  put(index + ".gz", gzipSync("bad"));
  expect(collect).toThrow(/compression/);
  packed(index, 'import("./missing-22222222.js")');
  expect(collect).toThrow(/Missing client module/);
  packed(index, 'import("./atlas-12345678.js")');
  put(client + "favicon.svg", Buffer.alloc(100000));
  expect(collect).toThrow(/size limit/);
  put(client + "favicon.svg", "icon");
  put(client + "robots.txt", "localhost");
  expect(collect).toThrow(/production/);
  put(client + "robots.txt", "https://" + host + "/sitemap.xml");
  put(api, 'import "./other";');
  expect(collect).toThrow(/Unexpected API/);
  remove(api);
  symlinkSync(join(folder, index), join(folder, api));
  expect(collect).toThrow(/regular file/);
  put("nginx-routing/production.json", '{"services":{}}');
  expect(collect).toThrow(/inventory/);
});
