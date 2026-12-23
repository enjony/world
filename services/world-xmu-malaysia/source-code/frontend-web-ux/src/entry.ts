import { downloads } from "./downloads";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import casting from "./assets/casting.glb?url&campus";
import { Model, Finish as F, concrete, edge, marble, type Paint, num } from "./kit";
import {
  stairDividers,
  rise,
  upper,
  lower,
  statue,
  plinth,
  frontSteps,
  stairReturn,
  stairZ,
  centerStairs,
  lawnSteps,
  type XYZ,
} from "./survey";
import { gatehouses } from "./gatehouses";

// From the upper walk in panorama 6 the two cheeks turn down into
// the lower apron. In the reverse view (5) the recess separates them.
function returnWalls(m: Model, sign: number) {
  const { inner, width, wall, head, tip, height } = stairReturn;
  const mid = sign * (inner + width / 2),
    gap = width - 2 * wall;
  const stone: Paint = [0xe5caba, 0xc0bdba];
  const profile: [number, number][] = [
    [head, height],
    [head + 0.58, height],
  ];
  const radius = 2.41;
  for (let i = -4; i <= 16; i++) {
    const angle = (i * Math.PI) / 32;
    profile.push([tip - radius + radius * Math.sin(angle), -rise + radius * Math.cos(angle)]);
  }
  for (const centre of [mid - (width - wall) / 2, mid + (width - wall) / 2]) {
    const l = centre - wall / 2,
      r = centre + wall / 2,
      base = -rise - 0.14;
    m.quad(
      [l, base, head],
      [l, height, head],
      [r, height, head],
      [r, base, head],
      stone,
      F.Granite,
    );
    for (let i = 1; i < profile.length; i++) {
      const [z, y] = profile[i - 1]!,
        [v, h] = profile[i]!;
      m.quad([l, y, z], [l, h, v], [r, h, v], [r, y, z], stone, F.Granite);
      m.quad([l, y, z], [l, base, z], [l, base, v], [l, h, v], stone, F.Granite);
      m.quad([r, h, v], [r, base, v], [r, base, z], [r, y, z], stone, F.Granite);
    }
  }
  // A recessed dark panel faces the plaza between the stone sill and lintel.
  m.box(mid, 0.12, head + 0.29, gap, 0.4, 0.58, stone, F.Granite);
  m.box(mid, height - 0.06, head + 0.29, gap, 0.12, 0.58, stone, F.Granite);
  m.box(mid, 0.65, head + 0.34, gap, 0.66, 0.48, 0x39332f, F.HonedStone);
  const x = mid - gap / 2;
  m.quad(
    [x, 0.25, head + 0.56],
    [x, -rise + 0.017, lower + 0.28],
    [x + gap, -rise + 0.017, lower + 0.28],
    [x + gap, 0.25, head + 0.56],
    edge,
    F.Granite,
  );
}

// The dark granite inlays continue down the risers. Share edges between
// colours so even a grazing view sees a flush, continuous flight.
function centralFlight(m: Model) {
  const limit = stairReturn.inner + stairReturn.wall / 2;
  const rear = centerStairs[0]!.height;
  m.quad(
    [-limit, 0.017, upper],
    [-limit, rear, upper],
    [limit, rear, upper],
    [limit, 0.017, upper],
    concrete,
    F.Granite,
  );
  const cuts = [-limit];
  for (let i = -4; i < 4; i++) {
    const x = (i + 0.5) * 2.4;
    cuts.push(x - 0.18, x + 0.18);
  }
  cuts.push(limit);
  for (const [j, { top, end, height: y }] of centerStairs.entries()) {
    const next = centerStairs[j + 1]?.height ?? -rise + 0.017;
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1]!,
        b = cuts[i]!;
      const stone: Paint = i % 2 ? [0xb0afac, 0xc0c1d0] : [0x595c62, 0x9597ab];
      m.quad(
        [a, y, top],
        [a, y, end],
        [b, y, end],
        [b, y, top],
        stone,
        i % 2 ? F.Granite : F.FlutedStone,
      );
      m.quad([a, y, end], [a, next, end], [b, next, end], [b, y, end], stone, F.Granite);
    }
  }
}

export function entrance(m: Model) {
  m.frame();
  // Clip the inner seating edge along the same chord as the full apron.
  const step = (x: number, z: number, y: number): XYZ => [x, y, stairZ(x, z)];
  const { half, bay, bays, apron } = frontSteps;
  // Order both sides from right to left so every tread faces the sky and
  // each riser faces the lower lawn when rendered with back-face culling.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < bays; i++) {
      let a = sign * (half + bay * (i + (sign > 0 ? 1 : 0))),
        b = a - bay;
      const surface = (from: number, to: number, y: number, tint: Paint, finish = F.Granite) =>
        m.quad(step(a, from, y), step(b, from, y), step(b, to, y), step(a, to, y), tint, finish);
      const riser = (q: number, from: number, to: number, tint: Paint, finish = F.Granite) =>
        m.quad(step(a, q, from), step(b, q, from), step(b, q, to), step(a, q, to), tint, finish);
      const endFace = (start: number, stop: number, y: number, bottom: number) => {
        if (i !== bays - 1) return;
        const x = sign > 0 ? a : b;
        const lo = sign > 0 ? start : stop,
          hi = sign > 0 ? stop : start;
        m.quad(
          step(x, lo, y),
          step(x, hi, y),
          step(x, hi, bottom),
          step(x, lo, bottom),
          edge,
          F.Granite,
        );
      };
      // Close the slab edges facing the two lawns and the side paths.
      surface(upper - apron, upper, 0.017, concrete);
      surface(lower, lower + apron, -rise + 0.017, concrete);
      riser(upper - apron, -0.24, 0.017, concrete);
      riser(lower + apron, -rise + 0.017, -rise - 0.24, concrete);
      endFace(upper - apron, upper, 0.017, -0.24);
      endFace(lower, lower + apron, -rise + 0.017, -rise - 0.24);
      // End the first seating bay inside the outer cheek.
      if (!i) {
        const x = stairReturn.inner + stairReturn.width - stairReturn.wall / 2;
        if (sign > 0) b = x;
        else a = -x;
      }
      riser(upper, 0.017, lawnSteps[0]!.height, concrete);
      for (const [j, t] of lawnSteps.entries()) {
        const { end, height: y } = t;
        const next = lawnSteps[j + 1]?.height ?? -rise + 0.017;
        surface(t.top, end, y, j % 2 ? [0xaba795, 0xe7e7ef] : [0xbab4a3, 0xebebf6], F.Seating);
        riser(end, y, next, [0x959083, 0x717287], F.Seating);
        endFace(t.top, end, y, next - 0.24);
      }
    }
    returnWalls(m, sign);
  }
  // Both posts straddle the ends of the seating. Bury the wall below
  // even the lowest exposed corner of the deep landing.
  for (const { x, head, foot } of stairDividers) {
    m.beam([x, 0.12, head], [x, 0.12 - rise, foot], 1.12, marble, F.Granite, "masonry", 1.52);
    m.beam([x, 0.95, head], [x, 0.95 - rise, foot], 0.92, edge, F.Granite, "masonry", 0.24);
    for (const [z, y] of [
      [head, 0],
      [foot, -rise],
    ] as const)
      m.box(x, y + 0.36, z, 1.2, 1.52, 1.1, marble, F.Granite);
  }
  for (const [z, y] of [
    [upper - apron / 2, 0],
    [lower + apron / 2, -rise],
  ] as const) {
    m.box(0, y - 0.143, z, half * 2, 0.32, apron, concrete, y === 0 ? F.FlutedStone : F.Granite);
  }
  centralFlight(m);
  m.site("statue");
  m.frame(statue);
  // A flush circular paving band surrounds a sloping planted bank.
  // Its radial joints stop where the planting begins.
  const sections = 80,
    radians = (2 * Math.PI) / sections;
  const ring = (i: number, r: number, y: number): XYZ => {
    const a = i * radians;
    return [r * Math.sin(a), -rise + y, r * Math.cos(a)];
  };
  // Inlay the joints flush with the stone. A separate lifted strip
  // leaves a thin ledge at every joint when viewed along the pavement.
  const floor = 0.009;
  for (let i = 0; i < sections; i++) {
    const stone: Paint = i % 3 === 0 ? [0xc2b4a9, 0xc5c1c3] : [0xc9bdb2, 0xc9c6c9];
    const panel = (r: number) => {
      const a = ring(i, r, floor),
        b = ring(i + 1, r, floor);
      const joint: XYZ = [a[0] + 0.019 * (b[0] - a[0]), a[1], a[2] + 0.019 * (b[2] - a[2])];
      return [a, joint, b] as const;
    };
    const [a, b, c] = panel(4.14),
      [d, e, f] = panel(plinth.apron - 0.017);
    m.quad(a, d, e, b, 0x9f948c, F.HonedStone);
    m.quad(b, e, f, c, stone, F.HonedStone);
    m.quad(
      d,
      ring(i, plinth.apron, floor),
      ring(i + 1, plinth.apron, floor),
      f,
      0xddd6c7,
      F.HonedStone,
    );
    for (const [inner, outer, a, b] of [
      [0.91, 3.03, 0.24, 0.24],
      [3.03, 3.67, 0.24, 0.188],
      [3.67, 4.17, 0.188, 0.005],
    ] as const) {
      m.quad(
        ring(i, inner, a),
        ring(i, outer, b),
        ring(i + 1, outer, b),
        ring(i + 1, inner, a),
        [0x51772a, 0x4e7119],
        F.Turf,
      );
    }
  }
  // Two longitudinal grates begin at the curved apron and follow
  // the pavement bands down to the first crossing at z=107.34.
  // Stay in the statue's local frame, including the cross joints.
  const channel = 2.12,
    channelHalf = 0.192;
  // Intersect the same chords as the apron, including the cut tiles
  // directly against its lip. A true arc here would expose the subgrade.
  const rim = (x: number) => {
    const i = Math.floor(Math.asin(x / plinth.apron) / radians);
    const [a, , u] = ring(i, plinth.apron, floor),
      [b, , v] = ring(i + 1, plinth.apron, floor);
    return u + ((v - u) * (x - a)) / (b - a);
  };
  const end = 107.34 - 0.21 - statue.z,
    rows = 11,
    pitch = 0.761;
  m.tier(2);
  for (const sign of [-1, 1]) {
    const strip = (offset: number, w: number, y: number, color: Paint) => {
      const a = sign * channel + offset - w / 2,
        b = a + w;
      const p = (x: number, z: number): XYZ => [x, -rise + y, z];
      m.quad(p(a, rim(a)), p(a, end), p(b, end), p(b, rim(b)), color, F.Steel);
    };
    strip(0, 2 * channelHalf, 0.006, 0x56555a);
    for (let i = -5; i <= 5; i++) strip(i * 0.033, 0.019, floor, 0x817e83);
    for (const side of [-1, 1]) strip(side * (channelHalf - 0.007), 0.014, floor, 0xb5aeab);
    for (let i = 0; i < rows; i++) {
      const z = end - i * pitch;
      m.box(sign * channel, -rise + 0.007, z, 0.388, 0.018, 0.013, edge, F.Steel);
    }
  }
  // The inner strip has broad transverse slabs, trimmed around the
  // apron. Longitudinal slots stay exposed on each side of this strip.
  const limit = channel - channelHalf;
  const slab = (x: number, z: number): XYZ => [x, -rise + floor, z];
  const cut = Math.ceil(Math.asin(limit / plinth.apron) / radians);
  for (let i = 0; i < rows; i++) {
    const top = end - i * pitch;
    const stone = i % 3 === 1 ? 0xaea8a7 : 0xb6afad;
    const line = top - 0.011;
    m.quad(
      slab(-limit, line),
      slab(-limit, top),
      slab(limit, top),
      slab(limit, line),
      0x968f91,
      F.HonedStone,
    );
    if (i < rows - 1) {
      const bottom = top - pitch;
      m.quad(
        slab(-limit, bottom),
        slab(-limit, line),
        slab(limit, line),
        slab(limit, bottom),
        stone,
        F.HonedStone,
      );
    } else
      for (let j = -cut; j < cut; j++) {
        const a = Math.max(-limit, ring(j, plinth.apron, floor)[0]);
        const b = Math.min(limit, ring(j + 1, plinth.apron, floor)[0]);
        m.quad(slab(a, rim(a)), slab(a, line), slab(b, line), slab(b, rim(b)), stone, F.HonedStone);
      }
  }
  m.tier(0);
  // One dressed monolith below a thin bronze footplate. There are
  // no horizontal masonry joints crossing the bronze lettering.
  m.box(
    0,
    -rise + plinth.stone / 2,
    0,
    plinth.width,
    plinth.stone,
    plinth.depth,
    [0x74767d, 0x82776c],
    F.HonedStone,
  );
  m.place(
    "kerb",
    0,
    -rise + plinth.stone + plinth.base / 2,
    0,
    1.56,
    plinth.base,
    1.36,
    0x474442,
    F.Bronze,
  );
  gatehouses(m);
}

// Only the static bronze is shared. Its plinth and setting follow the local survey.
export { casting };
export async function monument(material: T.Material, compact = false) {
  const asset = await downloads.decode(casting, compact, (bytes) =>
    new GLTFLoader().parseAsync(bytes, ""),
  );
  asset.scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const rgb = num(
      o.material.name === "Burnish"
        ? 0x57554b
        : o.material.name === "Vein"
          ? 0x454d56
          : o.material.name === "Recess"
            ? 0x222424
            : 0x36404d,
    );
    const g = o.geometry as T.BufferGeometry,
      n = g.getAttribute("position").count;
    const tint = new Float32Array(n * 3),
      map = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      tint.set(rgb, i * 3);
      map.set([...rgb, F.Bronze], i * 4);
    }
    g.setAttribute("day", new T.BufferAttribute(tint, 3));
    g.setAttribute("illustration", new T.BufferAttribute(map, 4));
    o.material = material;
  });
  asset.scene.scale.setScalar(1.067);
  asset.scene.position.set(statue.x, -rise + plinth.stone + plinth.base, statue.z);
  return asset.scene;
}
