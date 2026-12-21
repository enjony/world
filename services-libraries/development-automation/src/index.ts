import { brotliCompressSync, constants } from "node:zlib";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";

// Compress sequentially so large meshes never have to coexist in memory.
export async function compressAssets(directory: string) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(js|css|glb|bin)$/.test(entry.name)) continue;
    const file = resolve(directory, entry.name);
    const bytes = await Bun.file(file).bytes();
    await Bun.write(file + ".gz", Bun.gzipSync(bytes, { level: 9 }));
    await Bun.write(
      file + ".br",
      brotliCompressSync(bytes, {
        params: { [constants.BROTLI_PARAM_QUALITY]: bytes.length > 32 * 1024 * 1024 ? 7 : 11 },
      }),
    );
  }
}
