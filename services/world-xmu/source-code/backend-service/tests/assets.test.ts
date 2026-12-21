import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { pages } from "../pages";

test("compressed model responses keep their original media type and hide sidecar filenames from WebKit", async () => {
  const root = mkdtempSync(join(tmpdir(), "world-xmu-models-"));
  const dir = join(root, "dist/client/assets");
  const bytes = Buffer.from("glTF\x02\0\0\0");
  // Exercise the real HTTP response. Bun can append filenames when sending files.
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: pages(root) });
  try {
    mkdirSync(dir, { recursive: true });
    for (const [name, type] of [
      ["siming-v1.bin", "application/octet-stream"],
      ["campus-site.glb", "model/gltf-binary"],
    ] as const) {
      const file = join(dir, name);
      writeFileSync(file, bytes);
      writeFileSync(file + ".gz", gzipSync(bytes));
      writeFileSync(file + ".br", brotliCompressSync(bytes));
      for (const encoding of ["gzip", "br"]) {
        const response = await fetch(new URL("/assets/" + name, server.url), {
          headers: { "Accept-Encoding": encoding },
        });
        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Disposition")).toBe("inline");
        expect(response.headers.get("Content-Encoding")).toBe(encoding);
        expect(response.headers.get("Content-Type")).toBe(type);
        expect(response.headers.get("Vary")).toBe("Accept-Encoding");
        expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
      }
    }
  } finally {
    await server.stop(true);
    rmSync(root, { recursive: true, force: true });
  }
});
