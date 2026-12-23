import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

// Keep the 5120 px Blender source plates outside the web root. Only the
// explicit atlas viewer imports sheets, at a resolution suited to zooming
// into the facade on a phone without allocating an 18 MP decode surface.
const root = resolve(import.meta.dir, "../../models/sepang");
const stages = ["study", "detail"];
export function plateName(file: string) {
  for (const stage of stages) {
    const dir = join(root, stage);
    const name = file.slice(dir.length + 1);
    if (file === join(dir, name) && /^\d\d-\w+\.webp$/.test(name))
      return "plate-" + stage + "-" + name;
  }
}
export async function plates() {
  const files = new Map<string, string>();
  for (const stage of stages) {
    const dir = join(root, stage);
    for (const name of await readdir(dir)) {
      const file = join(dir, name);
      const entry = plateName(file);
      if (entry) files.set(entry, file);
    }
  }
  return files;
}
export async function plate(file: string) {
  const image = sharp(await readFile(file));
  const info = await image.metadata();
  if (info.width !== 5120 || info.height !== 3520 || info.format !== "webp")
    throw Error("Expected a 5120 × 3520 orthographic sheet: " + file);
  return image.resize({ width: 3200 }).webp({ quality: 89, effort: 4 }).toBuffer();
}
