import { landmarkFiles } from "./landmark-files";
import { packHero } from "./hero";
import { unpackHero } from "../frontend-web-ux/src/pages/home/hero-transfer";
import { resolve } from "node:path";
import { decompress } from "fzstd";
import { packGeometry, unpackGeometry } from "../frontend-web-ux/src/shared/geometry-transfer";
import { partBytes, type ModelParts } from "../frontend-web-ux/src/shared/parts";
import { packSite, unpackSite } from "../frontend-web-ux/src/campus/site-transfer";
import {
  districtTransfer,
  simingTransfer,
} from "../frontend-web-ux/src/pages/home/siming-transfer";
import { splitCampus } from "./split-campus";
import { campusOverview } from "./campus-overview";

function digest(bytes: Uint8Array) {
  return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

// Verify every byte of the geometry transform before shipping it.
function packedModel(
  name: string,
  data: ArrayBuffer,
  encode: (data: ArrayBuffer) => ArrayBuffer,
  decode: (data: ArrayBuffer) => ArrayBuffer,
) {
  const bytes = new Uint8Array(data);
  const before = digest(bytes);
  decode(encode(data));
  if (digest(bytes) !== before) throw Error("Transfer did not restore " + name + " exactly");
  return new Uint8Array(encode(data));
}

export async function prepareModels(web: string) {
  const source = resolve(web, "public/assets");
  const generated = new Map<string, Uint8Array>();
  // Compress the whole layer before cutting it. This preserves long runs
  // across boundaries and avoids hundreds of tiny requests for the terrain.
  function parts(name: string, data: Uint8Array): ModelParts {
    const frame = Bun.zstdCompressSync(data, { level: 19 });
    const restored = decompress(frame);
    if (digest(restored) !== digest(data)) throw Error("Model compression changed " + name);
    const files: string[] = [];
    for (let offset = 0; offset < frame.byteLength; offset += partBytes) {
      const part = frame.subarray(offset, offset + partBytes);
      const path = "assets/" + name + "-" + digest(part).slice(0, 16) + ".bin";
      generated.set(path, part);
      files.push("/" + path);
    }
    return { bytes: frame.byteLength, raw: data.byteLength, files };
  }
  const paths: Record<string, ModelParts> = {};
  for (const name of [
    "hero",
    "egret",
    "transit",
    "watersports",
    "campus-white",
    "campus-overview",
    "luxun",
    "chen-jiageng",
    ...landmarkFiles,
  ]) {
    // The bus kit lives beside the renderer, outside the public asset tree.
    const path =
      name === "transit"
        ? resolve(web, "src/pages/home/transit.glb")
        : resolve(source, name + ".glb");
    const data =
      name === "campus-overview"
        ? new Uint8Array(await campusOverview()).buffer
        : await Bun.file(path).arrayBuffer();
    paths["/assets/" + name + ".bin"] = parts(
      name,
      name === "hero" || name === "egret"
        ? packedModel(name, data, packHero, unpackHero)
        : packedModel(name, data, packGeometry, unpackGeometry),
    );
  }
  const { gate, district } = await splitCampus(resolve(source, "siming.glb"));
  for (const [file, bytes] of [
    [simingTransfer, gate],
    [districtTransfer, district],
  ] as const)
    paths["/assets/" + file] = parts(file.slice(0, -4), new Uint8Array(bytes));
  Bun.gc(true);
  const terrain = await Bun.file(resolve(source, "campus-site.glb")).arrayBuffer();
  const site = parts("campus-site", packedModel("campus-site.glb", terrain, packSite, unpackSite));

  async function write(client: string) {
    for (const [name, bytes] of generated) await Bun.write(resolve(client, name), bytes);
    generated.clear();
    // Build verification reads the exact manifest compiled into the loader.
    await Bun.write(resolve(client, "../models.json"), JSON.stringify({ paths, site }));
  }
  return { paths, site, write };
}
