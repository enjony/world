import { NodeIO } from "@gltf-transform/core";
import { deepStrictEqual, ok } from "node:assert";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { compile, kit } from "../sculta/compile";

const partBytes = 96_000;
const buildings = ["building-d", "building-k", "building-skyscraper-a", "building-skyscraper-c"];
const virtualId = "virtual:changsha-models";
export const isSurvey = (key: string) =>
  key === "streets" || key === "west" || key.startsWith("blocks_");

export function split(key: string, data: Uint8Array) {
  if (!/^[a-z][a-z_0-9]*$/.test(key) || !data.length) throw Error("Invalid resource " + key);
  const result = [];
  const multi = data.length > partBytes;
  const extension = multi || isSurvey(key) ? ".bin" : ".glb";
  for (let i = 0; i < data.length; i += partBytes) {
    const chunk = data.subarray(i, i + partBytes);
    const hash = createHash("sha256").update(chunk).digest("hex").slice(0, 8);
    const filename = "assets/" + key + (multi ? "-" + i / partBytes : "") + "-" + hash + extension;
    result.push({ filename, chunk });
  }
  return result;
}

// Use the first surveyed vertex, including for polygons crossing a band edge.
// Keep the source's row order, number formatting and line endings byte-for-byte.
export function partitionBuildings(source: Buffer) {
  const bands = Array.from({ length: 7 }, () => [] as Buffer[]);
  for (let start = 0; start < source.length; ) {
    const newline = source.indexOf(10, start);
    const end = newline < 0 ? source.length : newline + 1;
    const row = source.subarray(start, end);
    const coords = JSON.parse(row.toString("utf8"))?.[3];
    if (
      !Array.isArray(coords) ||
      coords.length < 6 ||
      coords.length % 2 ||
      !coords.every(Number.isFinite)
    )
      throw Error("Invalid building coordinates at byte " + start);
    const index = Math.max(0, Math.min(6, Math.floor((coords[1] + 1600) / 320)));
    bands[index]!.push(row);
    start = end;
  }
  return bands.map((rows) => Buffer.concat(rows));
}

// The original GLBs refer to Textures/colormap.png. A self-contained GLB can
// be parsed in memory without a second, unversioned request relative to the page.
export async function embedBuilding(path: string) {
  const io = new NodeIO();
  const doc = await io.readAsJSON(path);
  const { json } = doc;
  // Kenney's Unity export uses this extension only to select UV set zero.
  // Reject changes to the mapping rather than dropping an unknown transform.
  deepStrictEqual(json.extensionsUsed, ["KHR_texture_transform"]);
  for (const material of json.materials ?? []) {
    const info = material.pbrMetallicRoughness?.baseColorTexture;
    ok(info?.extensions, "Missing colormap");
    deepStrictEqual(info.extensions.KHR_texture_transform, { texCoord: 0 });
    info.texCoord = 0;
    delete info.extensions.KHR_texture_transform;
  }
  delete json.extensionsUsed;
  const result = await io.writeBinary(await io.readJSON(doc));
  const { json: embedded } = await io.binaryToJSON(result);
  ok(
    embedded.images?.length === 1 && embedded.images[0]?.bufferView !== undefined,
    "Missing embedded colormap",
  );
  return result;
}

export async function prepare(root: string) {
  const assets = new Map<string, Uint8Array>();
  assets.set("pavilion", (await compile()).bytes);
  for (const building of buildings) {
    const file = resolve(root, "models/kenney", building + ".glb");
    assets.set(building.replaceAll("-", "_"), await embedBuilding(file));
  }
  assets.set("streets", await readFile(resolve(root, "data/survey/streets.ndjson")));
  assets.set("west", await readFile(resolve(root, "data/survey/west.json")));
  const source = await readFile(resolve(root, "data/survey/buildings.ndjson"));
  for (const [index, bytes] of partitionBuildings(source).entries())
    assets.set("blocks_" + index, bytes);
  return assets;
}

export function cityAssets(root: string): Plugin {
  const files = new Map<string, Uint8Array>();
  let dev = false;
  return {
    name: "changsha-city-assets",
    configResolved(config) {
      dev = config.command === "serve";
    },
    resolveId(source) {
      if (source === virtualId) return "\0" + source;
    },
    async load(id) {
      if (id !== "\0" + virtualId) return;
      this.addWatchFile(kit);
      this.addWatchFile(resolve(root, "data/survey/west.json"));
      this.addWatchFile(resolve(root, "models/kenney/Textures/colormap.png"));
      for (const building of buildings)
        this.addWatchFile(resolve(root, "models/kenney", building + ".glb"));
      for (const name of ["streets", "buildings"])
        this.addWatchFile(resolve(root, "data/survey", name + ".ndjson"));
      const paths: Record<string, [string, number][]> = {};
      for (const [name, data] of await prepare(root)) {
        paths[name] = split(name, data).map(({ filename, chunk }) => {
          if (dev) files.set("/" + filename, chunk);
          else this.emitFile({ type: "asset", fileName: filename, source: chunk });
          return ["/" + filename, chunk.byteLength];
        });
      }
      return "export default " + JSON.stringify(paths);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? "";
        const bytes = files.get(url);
        if (!bytes) return next();
        res.setHeader(
          "Content-Type",
          url.endsWith(".glb") ? "model/gltf-binary" : "application/octet-stream",
        );
        res.end(Buffer.from(bytes));
      });
    },
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        const size = Buffer.byteLength(file.type === "chunk" ? file.code : file.source);
        if (size >= 100_000) throw Error(file.fileName + " exceeds 100 KB (" + size + ")");
      }
    },
  };
}
