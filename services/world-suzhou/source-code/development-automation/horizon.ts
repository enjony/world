import { decode, elevation, type Building } from "../frontend-web-ux/src/region/survey";

// For city-wide views keep the dominant mass of each 192 m square, at its
// actual location. Use the same read-back heights and grade as the street.
// The 256 m hill samples are shared with the detailed 64 m grids.
export function horizon(source: Buffer) {
  const roofs = new Map<string, { building: Building; y: number }>();
  const ridges: Buffer[] = [];
  for (let off = 0; off < source.length; ) {
    const id = source.readUInt16LE(off),
      size = source.readUInt32LE(off + 2);
    const data = decode(source.subarray(off + 6, off + 6 + size), id);
    off += size + 6;
    for (const b of data.buildings) {
      const key = Math.floor(b.x / 192) + "," + Math.floor(b.z / 192);
      const other = roofs.get(key)?.building;
      if (
        other &&
        (other.height > b.height || (other.height === b.height && other.w * other.d >= b.w * b.d))
      )
        continue;
      roofs.set(key, { building: b, y: elevation(data, b.x, b.z) });
    }
    if (data.relief) {
      const grid = Buffer.alloc(83);
      grid.writeUInt16LE(id);
      for (let i = 0; i < 81; i++)
        grid[i + 2] = Math.round(data.relief[4 * ((i % 9) + Math.floor(i / 9) * 33)]! / 8);
      ridges.push(grid);
    }
  }
  const header = Buffer.alloc(6);
  header.writeUInt16LE(ridges.length);
  header.writeUInt32LE(roofs.size, 2);
  const masses = Buffer.alloc(roofs.size * 8);
  const unit = (n: number) => Math.max(1, Math.min(255, Math.round(n)));
  let offset = 0;
  for (const { building: b, y } of roofs.values()) {
    masses.writeUInt16LE(Math.round((b.x + 68000) / 2), offset);
    masses.writeUInt16LE(Math.round((b.z + 27000) / 2), offset + 2);
    masses[offset + 4] = unit(b.w);
    masses[offset + 5] = unit(b.d);
    masses[offset + 6] = unit(b.height / 2);
    masses[offset + 7] = Math.round(y / 2);
    offset += 8;
  }
  return Buffer.concat([header, ...ridges, masses]);
}
