// The local origin is the front of Jiannan. Survey notes and the assignment
// of model levels to the approaches are in not-code/jiannan-relief.md.
export const hall = { x: -728.2, z: 25.93, yaw: -0.194 };
const rows = 25;
export const stand = {
  left: -150,
  right: 181,
  rows,
  steps: rows * 2,
  top: 7.92,
  landing: 6.25,
  run: 21.6,
  westRun: 38,
  eastRun: 26,
};
export const podium = { halfWidth: 3, steps: 16 };
const cosine = Math.cos(hall.yaw);
const sine = Math.sin(hall.yaw);
export const porch = { rise: 0.14, outer: 5, inner: 3, width: 15.6 };
export const porchSteps = Array.from({ length: porch.outer + porch.inner }, (_, i) => {
  const outer = i < porch.outer;
  return {
    depth: outer ? 4.25 - i * 0.35 : 1.52 - (i - porch.outer) * 0.32,
    width: outer ? porch.width + (porch.outer - i - 1) * 0.7 : porch.width - 1.1,
    height: (i + 1) * porch.rise,
  };
});

// Paired points along the upper balustrade and the toe of the slope,
// read from the open-air field in the aerial photo, relative to the portico.
// The east bank curls back towards Chengzhi. A single parabola cuts it off.
export const sections = [
  [-188, -153, 93, -136, 104.8],
  [-170, -142, 77, -125.8, 90],
  [-154, -131, 63.8, -116, 78.4],
  [-135, -117.5, 50.5, -103, 65.8],
  [-122, -108.5, 41.2, -96.6, 58.6],
  [-110, -99, 33.4, -89.05, 51.6],
  [-91, -84.5, 23.1, -76, 42.7],
  [-74, -70, 15.2, -62, 35.2],
  [-57, -55, 8.2, -50.5, 29.4],
  [-43, -43, 6.25, -43, 27.85],
  [-18, -18, 6.25, -18, 27.85],
  [69, 69, 6.25, 69, 27.85],
  [89, 89, 6.75, 88.2, 28.35],
  [105, 105, 8, 102.6, 29.5],
  [123, 122.4, 11.4, 116.7, 32.1],
  [137, 136.1, 15.6, 128, 35.1],
  [150, 148, 21.5, 137.4, 39.4],
  [162, 158.6, 29, 144.7, 44.6],
  [174, 167.2, 38.8, 150.2, 50.3],
  [186, 172.8, 49.8, 153.6, 57],
  [196, 174, 60, 154.6, 62],
  [207, 171.5, 71.5, 153.4, 67],
] as const;

export const bays = [
  { a: stand.left - stand.westRun, b: stand.left, kind: "end" },
  { a: stand.left, b: -119, kind: "seats" },
  { a: -119, b: -115, kind: "stairs" },
  { a: -115, b: -5, kind: "seats" },
  { a: -5, b: -podium.halfWidth, kind: "stairs" },
  { a: -podium.halfWidth, b: podium.halfWidth, kind: "podium" },
  { a: podium.halfWidth, b: 5, kind: "stairs" },
  { a: 5, b: 123, kind: "seats" },
  { a: 123, b: 127, kind: "stairs" },
  { a: 127, b: stand.right, kind: "seats" },
  { a: stand.right, b: stand.right + stand.eastRun, kind: "end" },
] as const;
type Kind = (typeof bays)[number]["kind"];
// The two brick walks break the seat rows into three groups. Each walk
// widens one tier and its corresponding tread, preserving the total run.
// Distances count up from the track, including the base of the dais.
function profile(perRow: 1 | 2) {
  const pitch = stand.run / (stand.rows + 2);
  const count = stand.rows * perRow;
  let distance = 0;
  return Array.from({ length: count }, (_, i) => {
    const tier = (i + 1) / perRow;
    const wide = tier === 8 || tier === 17;
    const depth = pitch / perRow + (wide ? pitch : 0);
    distance += depth;
    return {
      distance,
      depth,
      wide,
      back: stand.landing + stand.run - distance,
      height: (stand.top * (i + 1)) / count,
    };
  });
}
export const seats = profile(1);
const stairs = profile(2);
export const courses = (kind: Kind) => (kind === "stairs" || kind === "podium" ? stairs : seats);
export const daisLevel = stairs[podium.steps - 1]!;
export const taper = (station: number) =>
  Math.max(
    0,
    Math.min(
      1,
      (station - stand.left + stand.westRun) / stand.westRun,
      (stand.right + stand.eastRun - station) / stand.eastRun,
    ),
  );

const cells = sections.slice(1).map(([b, u, v, p, q], i) => {
  const [a, x, z, ex, ez] = sections[i]!;
  const dx = ex - x,
    dz = ez - z;
  const sx = u - x,
    sz = v - z;
  const bx = p - u - dx,
    bz = q - v - dz;
  return {
    a,
    b,
    x,
    z,
    dx,
    dz,
    sx,
    sz,
    bx,
    bz,
    left: Math.min(x, u, ex, p) - 8,
    right: Math.max(x, u, ex, p) + 8,
    near: Math.min(z, v, ez, q) - 8,
    far: Math.max(z, v, ez, q) + 8,
  };
});

// Station follows the bank. Depth runs from the back of the upper walk
// down the aisle, in the same coordinates as the individual treads.
export function seatPoint(station: number, depth: number) {
  const c = cells.find((c) => station <= c.b) ?? cells.at(-1)!;
  const t = (station - c.a) / (c.b - c.a),
    r = (depth - stand.landing) / stand.run;
  return { x: c.x + t * c.sx + r * (c.dx + t * c.bx), z: c.z + t * c.sz + r * (c.dz + t * c.bz) };
}
export function standPoint(station: number, depth: number) {
  const { x, z } = seatPoint(station, depth);
  return { x: hall.x + x * cosine + z * sine, z: hall.z - x * sine + z * cosine };
}

export function standFrame(x: number, z: number) {
  if (x < -940 || x > -538 || z < -8 || z > 160) return;
  const u = (x - hall.x) * cosine - (z - hall.z) * sine;
  const v = (x - hall.x) * sine + (z - hall.z) * cosine;
  for (const c of cells) {
    if (u < c.left || u > c.right || v < c.near || v > c.far) continue;
    const dx = u - c.x,
      dz = v - c.z;
    const left = dx * c.dz - dz * c.dx;
    const right = (dx - c.sx) * (c.dz + c.bz) - (dz - c.sz) * (c.dx + c.bx);
    if (left < -1e-6 || right > 1e-6) continue;
    // Invert the ruled quadrilateral. The fractional station at a fixed
    // depth is linear. A tapered aisle needs both coordinates at once.
    let t = left / (left - right),
      r = 0;
    for (let j = 0; j < 4; j++) {
      const vx = c.dx + t * c.bx,
        vz = c.dz + t * c.bz,
        wx = c.sx + r * c.bx,
        wz = c.sz + r * c.bz;
      const ex = dx - t * c.sx - r * vx,
        ez = dz - t * c.sz - r * vz,
        det = wx * vz - wz * vx;
      t += (ex * vz - ez * vx) / det;
      r += (ez * wx - ex * wz) / det;
    }
    const depth = stand.landing + r * stand.run;
    if (depth >= -1e-8 && depth < stand.landing + stand.run - 1e-9)
      return { station: c.a + t * (c.b - c.a), depth };
  }
}

export function standHeight(x: number, z: number) {
  const f = standFrame(x, z);
  if (!f) return 0;
  const { station, depth } = f;
  const factor = taper(station);
  if (depth <= stand.landing) {
    if (Math.abs(station) < 9.3) {
      for (let i = porchSteps.length - 1; i >= 0; i--) {
        const step = porchSteps[i]!;
        if (depth <= step.depth && Math.abs(station) <= step.width / 2)
          return stand.top + step.height;
      }
    }
    return stand.top * factor;
  }
  const kind = bays.find((b) => station <= b.b + 1e-8)!.kind;
  const distance = stand.landing + stand.run - depth;
  const t = courses(kind).find((item) => distance <= item.distance + 1e-8)!;
  return factor * (kind === "podium" ? Math.max(t.height, daisLevel.height) : t.height);
}
