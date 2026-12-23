import { downloads } from "./downloads";
import * as T from "three";
import parcels from "./assets/parcels.bin?url&campus";
import cladding from "./assets/cladding.bin?url&campus";
import { layout, decode } from "./cladding";

export async function survey() {
  const [finish, land] = await Promise.all([downloads.read(cladding), downloads.read(parcels)]);
  return (buildings: T.Group) => ({
    cladding: decode(finish, layout(buildings)),
    parcels: decodeParcels(land),
  });
}

// Reusable land-use swatches, in Cover order. The sparse survey is indexed
// in local campus metres. Empty lots use the continuous hand-built paving.
export const coverColours = [
  0, 0x13290c, 0x204610, 0x315c15, 0x41741a, 0x588b15, 0xa77163, 0xce978e, 0xcbcbd4, 0xe3e1eb,
  0xaaa8b3, 0x928e97, 0x33333c, 0x4a4d5b, 0x626675, 0x9a9e89, 0x673a2d, 0xe6b4ac, 0x495671,
  0x32556f, 0x385831, 0x4f6e40,
];

export function decodeParcels(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const w = 1536,
    h = 1280;
  if (
    buffer.byteLength < 12 ||
    buffer.byteLength % 2 ||
    view.getUint32(0) !== 0x584d4c31 ||
    view.getUint32(4, true) !== w ||
    view.getUint32(8, true) !== h
  )
    throw Error("Invalid landscape header");
  const pixels = new Uint8Array(w * h * 4);
  let offset = 0;
  for (let i = 12; i < view.byteLength; i += 2) {
    const run = view.getUint16(i, true),
      end = offset + (run >> 5) + 1,
      kind = run & 31;
    if (end > w * h || kind >= coverColours.length) throw Error("Invalid landscape parcel");
    if (kind) {
      const rgb = coverColours[kind]!;
      for (let j = offset; j < end; j++) {
        pixels[j * 4] = rgb >> 16;
        pixels[j * 4 + 1] = rgb >> 8;
        pixels[j * 4 + 2] = rgb;
        pixels[j * 4 + 3] = 255;
      }
    }
    offset = end;
  }
  if (offset !== w * h) throw Error("Incomplete landscape survey");
  const texture = new T.DataTexture(pixels, w, h);
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
