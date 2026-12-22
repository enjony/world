import { clamp, inside, transform, type Point } from "../geography";

export const size = 2048;
export const slot = (x: number, z: number) =>
  (Math.floor((z + 1024) / size) + 16) * 64 + Math.floor((x + 1024) / size) + 36;
export const origin = (id: number): Point => [
  ((id % 64) - 36) * size - 1024,
  (Math.floor(id / 64) - 16) * size - 1024,
];
export const districtNames = [
  "姑苏区",
  "苏州工业园区",
  "相城区",
  "虎丘区",
  "吴中区",
  "吴江区",
] as const;
export type District = (typeof districtNames)[number];
export type Box = { x: number; z: number; w: number; d: number };
export type Shape = Box & { kind: number; name: string; path: Point[]; holes: Point[][] };
export type Building = Shape & { height: number; estimated: boolean };
export type Way = Box & {
  kind: number;
  name: string;
  path: Point[];
  width: number;
  // Distances along the whole bridge, independent of tile boundaries.
  start: number;
  span: number;
};
export type Cell = {
  id: number;
  relief?: Uint16Array;
  districts: Shape[];
  ground: Shape[];
  ways: Way[];
  buildings: Building[];
};
export function bounds(path: Point[]): Box {
  let west = Infinity,
    east = -Infinity,
    north = Infinity,
    south = -Infinity;
  for (const [x, z] of path) {
    west = Math.min(x, west);
    east = Math.max(x, east);
    north = Math.min(z, north);
    south = Math.max(z, south);
  }
  return {
    x: (west + east) / 2,
    z: (north + south) / 2,
    w: (east - west) / 2,
    d: (south - north) / 2,
  };
}
export function near(b: Box, x: number, z: number, pad = 0) {
  return Math.abs(b.x - x) <= b.w + pad && Math.abs(b.z - z) <= b.d + pad;
}
export function contains(s: Shape, x: number, z: number) {
  return near(s, x, z) && inside(x, z, s.path) && !s.holes.some((r) => inside(x, z, r));
}
export function districtAt(cell: Cell, x: number, z: number) {
  return cell.districts.find((d) => contains(d, x, z))?.name as District | undefined;
}
export function range(x: number, z: number, rx: number, rz = rx): number[] {
  const result: number[] = [];
  const col = (u: number) => Math.floor((u + 1024) / size) + 36;
  const row = (v: number) => Math.floor((v + 1024) / size) + 16;
  for (let i = Math.max(0, row(z - rz)); i <= Math.min(63, row(z + rz)); i++)
    for (let j = Math.max(0, col(x - rx)); j <= Math.min(63, col(x + rx)); j++)
      result.push(i * 64 + j);
  return result.sort((a, b) => {
    const [u, v] = origin(a),
      [r, s] = origin(b);
    return Math.hypot(u + 1024 - x, v + 1024 - z) - Math.hypot(r + 1024 - x, s + 1024 - z);
  });
}

export function decode(bytes: Uint8Array, id = -1): Cell {
  const [ox, oz] = id === -1 ? [0, 0] : origin(id);
  if (
    bytes[0] !== 83 ||
    bytes[1] !== 90 ||
    bytes[2] !== 1 ||
    bytes[3]! > 2 ||
    (id === -1) !== (bytes[3] === 2)
  )
    throw Error("无效的苏州地理数据");
  let cursor = 4;
  const byte = () => {
    if (cursor >= bytes.length) throw Error("地图分片不完整");
    return bytes[cursor++]!;
  };
  const uint = () => {
    let n = 0;
    for (let bits = 0; bits < 28; bits += 7) {
      const a = byte();
      n |= (a & 127) << bits;
      if (a < 128) return n;
    }
    throw Error("无效的地图记录");
  };
  const delta = () => {
    const n = uint();
    return (n >>> 1) ^ -(n & 1);
  };
  const unit = id === -1 ? 4 : 0.25;
  const line = (step = unit) => {
    const path: Point[] = [];
    let x = ox,
      z = oz;
    for (let n = uint(); n; n--) {
      x += delta() * step;
      z += delta() * step;
      path.push([x, z]);
    }
    return path;
  };
  let relief: Uint16Array | undefined;
  if (bytes[3] === 1) {
    relief = new Uint16Array(33 * 33);
    for (let i = 0; i < relief.length; i++) relief[i] = (i % 33 ? relief[i - 1]! : 0) + delta();
  }
  const names = [""];
  const utf8 = new TextDecoder();
  for (let n = uint(); n; n--) {
    const len = uint();
    names.push(utf8.decode(bytes.subarray(cursor, cursor + len)));
    cursor += len;
  }
  const cell: Cell = { id, relief, districts: [], ground: [], ways: [], buildings: [] };
  for (let n = uint(); n; n--) {
    const tag = byte(),
      kind = tag % 64,
      value = uint(),
      name = names[uint()]!;
    if (kind >= 16 && kind < 30) {
      const start = tag >= 64 ? uint() / 4 : 0,
        span = tag >= 64 ? uint() / 4 : 0;
      const path = line();
      cell.ways.push({ ...bounds(path), kind, name, path, width: value / 10, start, span });
    } else {
      // Rare thin courtyards use millimetre deltas to preserve topology.
      const step = (tag & 128) !== 0 ? 0.001 : unit;
      const count = uint(),
        path = line(step),
        holes: Point[][] = [];
      for (let j = 0; j < count; j++) holes.push(line(step));
      const shape = { ...bounds(path), kind, name, path, holes };
      if (kind >= 30) cell.buildings.push({ ...shape, height: value / 2, estimated: false });
      else (kind >= 10 ? cell.districts : cell.ground).push(shape);
    }
  }
  for (let n = uint(); n; n--) {
    const x = ox + byte() + 256 * byte(),
      z = oz + byte() + 256 * byte();
    const angle = (byte() * Math.PI) / 256,
      w = byte() / 2,
      d = byte() / 2,
      height = byte(),
      kind = byte();
    const path = [
      transform(x, z, angle, -w, -d),
      transform(x, z, angle, w, -d),
      transform(x, z, angle, w, d),
      transform(x, z, angle, -w, d),
    ];
    cell.buildings.push({
      ...bounds(path),
      kind,
      name: "",
      path,
      holes: [],
      height,
      estimated: true,
    });
  }
  if (cursor !== bytes.byteLength) throw Error("地图分片长度不符");
  return cell;
}

export function unpack(buffer: ArrayBuffer, id: number) {
  const view = new DataView(buffer);
  for (let cursor = 0; cursor + 6 <= buffer.byteLength; ) {
    const key = view.getUint16(cursor, true),
      length = view.getUint32(cursor + 2, true);
    cursor += 6;
    if (key === id) return decode(new Uint8Array(buffer, cursor, length), id);
    cursor += length;
  }
  throw Error("缺少街区 " + id);
}

// Exactly the same diagonal and corner samples as the rendered triangle mesh.
export function elevation(cell: Cell, x: number, z: number) {
  const values = cell.relief;
  if (!values) return 0;
  const [ox, oz] = origin(cell.id);
  const u = clamp((x - ox) / 64, 0, 32),
    v = clamp((z - oz) / 64, 0, 32);
  const a = Math.min(31, Math.floor(u)),
    b = Math.min(31, Math.floor(v));
  const i = b * 33 + a;
  const s = u - a,
    t = v - b;
  return (
    (s + t <= 1
      ? values[i]! * (1 - s - t) + values[i + 1]! * s + values[i + 33]! * t
      : values[i + 34]! * (s + t - 1) + values[i + 1]! * (1 - t) + values[i + 33]! * (1 - s)) / 4
  );
}
