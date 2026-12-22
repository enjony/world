import { realpath } from "node:fs/promises";
import { join, sep, resolve } from "node:path";
import { partBytes, type ResourceParts } from "../frontend-web-ux/src/shared/parts";

// Preserve the original WebP bitstream, including its alpha and colour profiles.
// Hash all streamed material textures (including single-part ones) for
// repeat visits. Other small, standalone downloads keep their public URLs.
export async function prepareImages(web: string) {
  const source = await realpath(resolve(web, "public"));
  const parts: Record<string, ResourceParts> = {};
  const generated = new Map<string, Uint8Array>();
  const paths = [...new Bun.Glob("**/*").scanSync({ cwd: source, onlyFiles: true, dot: true })]
    .filter((file) => /\.webp$/i.test(file))
    .sort();
  for (const path of paths) {
    const file = Bun.file(join(source, path));
    if (file.size < 100_000 && !path.startsWith("assets/materials/")) continue;
    const bytes = await file.bytes();
    const files: string[] = [];
    for (let start = 0; start < bytes.byteLength; start += partBytes) {
      const chunk = bytes.subarray(start, start + partBytes);
      const hash = new Bun.CryptoHasher("sha256").update(chunk).digest("hex").slice(0, 16);
      const name = "/" + path.replace(/\.webp$/i, "-" + hash + ".part");
      generated.set(name, chunk);
      files.push(name);
    }
    parts["/" + path] = { bytes: bytes.byteLength, files };
  }

  async function write(client: string) {
    const output = await realpath(client);
    if (output === source || output.startsWith(source + sep) || source.startsWith(output + sep))
      throw Error("WebP output must be separate from public assets");
    for (const [name, bytes] of generated) await Bun.write(join(output, name), bytes);
    await Bun.write(resolve(output, "../images.json"), JSON.stringify(parts));
  }
  return { parts, write };
}
