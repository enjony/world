import { expect, test } from "bun:test";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { downloadParts, partBytes } from "../../frontend-web-ux/src/shared/parts";
import { prepareImages } from "../images";

async function temporaryClient(check: (client: string, dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "world-xmu-webp-"));
  const client = join(dir, "dist/client");
  try {
    await mkdir(client, { recursive: true });
    await check(client, dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("WebP material textures and large images use immutable parts and preserve the source", async () => {
  await temporaryClient(async (client, dir) => {
    const web = join(dir, "web");
    const source = join(web, "public/assets");
    await Bun.write(join(source, "small.webp"), new Uint8Array(99_999));
    await Bun.write(join(source, "other.bin"), new Uint8Array(100_001));
    const path = "/assets/materials/tree-v1.webp";
    const bytes = new Uint8Array(100_000).fill(11);
    await Bun.write(join(web, "public", path), bytes);
    const images = await prepareImages(web);
    expect(Object.keys(images.parts)).toEqual([path]);
    expect(images.parts[path]?.bytes).toBe(100_000);
    expect(images.parts[path]?.files).toHaveLength(2);
    await expect(images.write(join(web, "public"))).rejects.toThrow("separate");
    await images.write(client);
    expect(await Bun.file(join(client, path)).exists()).toBe(false);
    expect(await Bun.file(join(web, "public", path)).bytes()).toEqual(bytes);
    expect(await Bun.file(join(client, "../images.json")).json()).toEqual(images.parts);
  });
});

test("every streamed texture and large WebP is restored exactly from content-addressed parts", async () => {
  await temporaryClient(async (client) => {
    const web = fileURLToPath(new URL("../../frontend-web-ux/", import.meta.url));
    const source = join(web, "public");
    const images = await prepareImages(web);
    await images.write(client);
    const paths = [...new Bun.Glob("**/*.webp").scanSync({ cwd: source })]
      .filter(
        (file) =>
          file.startsWith("assets/materials/") || Bun.file(join(source, file)).size >= 100_000,
      )
      .map((file) => "/" + file)
      .sort();
    expect(paths).toContain("/assets/materials/sky-v1.webp");
    expect(Object.keys(images.parts)).toEqual(paths);
    for (const path of paths) {
      const { bytes, files } = images.parts[path]!;
      const original = await Bun.file(join(source, path)).bytes();
      expect(bytes).toBe(original.length);
      expect(files).toHaveLength(Math.ceil(bytes / partBytes));
      for (const [i, file] of files.entries()) {
        const part = await Bun.file(join(client, file)).bytes();
        expect(part.length).toBeLessThan(100_000);
        expect(part.length).toBe(Math.min(partBytes, bytes - i * partBytes));
        const hash = new Bun.CryptoHasher("sha256").update(part).digest("hex").slice(0, 16);
        expect(file).toBe(path.replace(/\.webp$/, "-" + hash + ".part"));
      }
      const assembled = await downloadParts(images.parts[path]!, {
        protocol: "h2",
        request: async (file) => new Response(Bun.file(join(client, file))),
      });
      expect(Buffer.from(assembled).equals(Buffer.from(original))).toBe(true);
    }
  });
});
