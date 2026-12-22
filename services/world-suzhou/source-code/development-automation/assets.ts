import { NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { compile, kit, ceramics } from "../sculta/compile";

const partBytes = 96_000;
export const digest = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
export function split(key: string, data: Uint8Array) {
  if (!/^[a-z][a-z_]+$/.test(key) || !data.length) throw Error("Invalid model " + key);
  const result = [];
  for (let i = 0; i < data.length; i += partBytes) {
    const chunk = data.subarray(i, i + partBytes);
    const filename =
      "assets/" +
      key +
      (data.length > partBytes ? "-" + i / partBytes : "") +
      "-" +
      digest(chunk).slice(0, 8) +
      (data.length > partBytes ? ".bin" : ".glb");
    result.push({ filename, chunk });
  }
  return result;
}

// Keep the original glTF, its textures and all normals in models/. Retain real UVs
// and silhouettes while using just one small embedded image for indirect light.
export async function prepare(root: string) {
  const io = new NodeIO();
  const models = new Map<string, Uint8Array>();
  models.set("riverside", (await compile()).bytes);
  models.set("teaware", (await compile(ceramics)).bytes);
  for (const name of ["chinese_screen_panels", "chinese_tea_table", "chinese_stool"]) {
    const scene = await io.read(resolve(root, "models/polyhaven/" + name + ".gltf"));
    for (const mat of scene.getRoot().listMaterials()) {
      mat
        .setNormalTexture(null)
        .setOcclusionTexture(null)
        .setMetallicRoughnessTexture(null)
        .setMetallicFactor(0)
        .setRoughnessFactor(0.8);
    }
    for (const mesh of scene.getRoot().listMeshes())
      for (const primitive of mesh.listPrimitives()) {
        primitive.getAttribute("TANGENT")?.dispose();
      }
    for (const texture of scene.getRoot().listTextures()) {
      if (
        !scene
          .getRoot()
          .listMaterials()
          .some((m) => m.getBaseColorTexture() === texture)
      ) {
        texture.dispose();
        continue;
      }
      const image = await sharp(texture.getImage()!).resize(384).jpeg({ quality: 79 }).toBuffer();
      texture.setImage(image).setMimeType("image/jpeg").setURI("");
    }
    models.set(name, await io.writeBinary(scene));
  }
  return models;
}

export function cityAssets(root: string): Plugin {
  const files = new Map<string, Uint8Array>();
  let dev = false;
  return {
    name: "suzhou-architecture",
    configResolved(config) {
      dev = config.command === "serve";
    },
    resolveId(source) {
      if (source === "virtual:suzhou-models") return "\0" + source;
    },
    async load(id) {
      if (id !== "\0virtual:suzhou-models") return;
      this.addWatchFile(kit);
      this.addWatchFile(ceramics);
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
