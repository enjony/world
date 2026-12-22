import { brotliCompressSync, constants } from "node:zlib";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";

// Compress sequentially so large meshes never have to coexist in memory.
export async function compressAssets(directory: string) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(js|css|glb|bin|html|svg)$/.test(entry.name)) continue;
    const file = resolve(directory, entry.name);
    const bytes = await Bun.file(file).bytes();
    const gzip = Bun.gzipSync(bytes, { level: 9 });
    // RFC 1952 OS byte. Use Unix across workstations so identical model
    // sidecars can be reused from an existing Linux release byte for byte.
    gzip[9] = 3;
    await Bun.write(file + ".gz", gzip);
    await Bun.write(
      file + ".br",
      brotliCompressSync(bytes, {
        params: { [constants.BROTLI_PARAM_QUALITY]: bytes.length > 32 * 1024 * 1024 ? 7 : 11 },
      }),
    );
  }
}
