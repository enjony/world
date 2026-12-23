import { Display, Glass, Grass, TowerGlass } from "../finishes";
import { frame, tone, type Batch } from "../mesh";
import type { Landmark, Sign } from "../region/landmark";
import { addSolids, type Kit } from "../region/sculta-parts";
import { dropOff, interiors, lobbySigns } from "./lobby";
import { offices, point, rect, obstruction, type Office } from "./offices";
import { signage } from "./signage";
import type { Point } from "../geography";

type Wing = { u: number; v: number; w: number; d: number; front: boolean };
function campus(o: Office): Landmark {
  const two = o.id === "ms-26";
  const red = two ? 0xb94834 : 0x9e3a29,
    rail = two ? 0x93402e : 0x773226,
    silver = 0xacb5b7;
  const lower = two ? 9.32 : 8.38,
    count = two ? 5 : 7,
    span = two ? 4.53 : 4.01;
  const high = lower + span * count + 2.53;
  const wings: Wing[] = two
    ? [
        { u: 4.1, v: 16.17, w: 75.6, d: 13.1, front: true },
        { u: -1.6, v: -16.52, w: 80.5, d: 12.26, front: false },
      ]
    : [
        { u: -5.7, v: 17.9, w: 71.4, d: 15.2, front: true },
        { u: 5.72, v: -17.4, w: 71.55, d: 16.14, front: false },
      ];
  const left = two ? -32 : -39,
    right = two ? 40 : 28;
  const rear = two ? -20.5 : -23.8;
  const gap = o.door;
  const solid = [
    rect(o, (left + right) / 2, (o.front - 16 + rear) / 2, right - left, o.front - 16 - rear),
    rect(o, (left + gap - 7.57) / 2, o.front - 8, gap - 7.57 - left, 16),
    rect(o, (right + gap + 7.57) / 2, o.front - 8, right - gap - 7.57, 16),
    ...[-1, 1].map((s) => rect(o, gap + 4.58 * s, o.front, 6, 0.39)),
    ...obstruction(o),
  ];
  if (two) solid.push(rect(o, 24.1, 26.55, 39.35, 11.1), rect(o, -40.85, 26.65, 21.65, 11.1));
  else solid.push(rect(o, -36.5, 22.7, 30.7, 7.83), rect(o, 29.9, 21.75, 59, 10));
  const trees: Point[] = [],
    signs: Sign[] = lobbySigns(o);
  const sign = (
    u: number,
    y: number,
    v: number,
    angle: number,
    w: number,
    h: number,
    title: string,
    color: string,
    brand = false,
  ) => {
    const [x, z] = point(o, u, v);
    signs.push({ at: [x, y, z], angle: o.angle + angle, w, h, title, color, brand });
  };
  sign(two ? -7 : 5.2, 1.22, two ? 60.28 : 59.28, 0, 8.6, 1.94, "Microsoft", "#253b42", true);
  const wing = wings[0]!;
  sign(
    wing.u + wing.w / 2 + 0.17,
    high - 1.24,
    wing.v,
    -Math.PI / 2,
    7.1,
    1.55,
    "Microsoft",
    two ? "#b94834" : "#9e3a29",
    true,
  );
  if (!two) {
    for (const [i, glyph] of Array.from("微软中国").entries())
      sign(-41.54, high - 2.5 - 2 * i, 21.6, Math.PI / 2, 1.84, 1.93, glyph, "#9e3a29");
  }
  for (const s of [-1, 1])
    for (let n = 0; n < 5; n++) {
      const u = s * (two ? 44 : 43) + s * n * 0.75,
        v = 49 + n * 7.86;
      trees.push(point(o, u, v));
      solid.push(rect(o, u, v, 1.16, 1.16));
    }
  const marker = two ? -7 : 5.2;
  solid.push(rect(o, marker, two ? 60 : 59, 10.28, 1.87));
  function draw(b: Batch, detail: boolean, parts?: Kit) {
    const { box, at } = frame(b, o.x, o.z, o.angle);
    function glass(u: number, h: number, v: number, w: number, t: number, d: number, c = 0x66808b) {
      b.surface = Glass;
      box(u, h, v, w, t, d, c);
      b.surface = 0;
    }
    function wall(a: number, e: number, v: number, lo: number, hi: number) {
      const w = e - a;
      if (w < 0.12) return;
      glass((a + e) / 2, (lo + hi) / 2, v, w, hi - lo, 0.3, 0x49616b);
      const n = Math.max(1, Math.round(w / 1.68));
      for (let i = 0; i <= n; i++)
        box(a + (i * w) / n, (lo + hi) / 2, v, 0.076, hi - lo, 0.487, 0x9caaa9);
      for (let i = lo + 3.91; i < hi; i += 4.1) box((a + e) / 2, i, v, w, 0.265, 0.465, 0x3a4d56);
    }
    // The double-height base has an open bay. Never put the opaque first
    // floor slab, glazing or the generic survey facade across the route.
    wall(left, gap - 7.56, o.front, 0, lower);
    wall(gap + 7.56, right, o.front, 0, lower);
    wall(gap - 7.56, gap + 7.56, o.front, 4.67, lower);
    wall(left, right, rear, 0, lower);
    for (const x of [left, right]) {
      glass(x, lower / 2, (o.front + rear) / 2, 0.38, lower, o.front - rear, 0x546d76);
      for (let v = rear; v < o.front; v += 1.88) box(x, lower / 2, v, 0.53, lower, 0.105, silver);
    }
    box(
      (left + right) / 2,
      lower - 0.16,
      (o.front + rear) / 2,
      right - left,
      0.34,
      o.front - rear,
      0xe2e1d7,
    );
    // Recessed glass atrium, visibly narrower than both wings.
    const core = two ? 57 : 54;
    glass(0, (high + lower) / 2 - 0.34, 0, core, high - lower - 0.81, 21.62, 0x657e88);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= count; i++)
        box((s * core) / 2, lower + 1.04 + i * span, 0, 0.37, 0.18, 20.83, silver);
      for (let j = -5; j <= 5; j++)
        box((s * core) / 2, (high + lower) / 2, j * 1.88, 0.32, high - lower, 0.129, 0xc3cdcd);
    }
    for (const { u, v, w, d, front } of wings) {
      const side = front ? 1 : -1,
        face = v + (side * d) / 2;
      const bottom = lower + 1.13,
        h = span * count;
      const edge = w / 2 - 1.27;
      box(u, lower + 0.58, v, w, 1.16, d, red);
      box(u, high - 0.697, v, w, 1.394, d, red);
      // Multiple depth planes: glass, dark spandrel, extruded ledges, sunshade
      // fins and an outer ceramic return at the two ends of each glazed wall.
      glass(u, bottom + h / 2, v, w - 1.23, h + 0.01, d - 1.36, 0x40535b);
      const pane = face - side * 0.61;
      const vertical = (x: number, y: number) => at(u + x, y, pane);
      b.surface = TowerGlass;
      if (front)
        b.quad(
          vertical(-edge, bottom),
          vertical(edge, bottom),
          vertical(edge, bottom + h),
          vertical(-edge, bottom + h),
          0x89a5b1,
        );
      else
        b.quad(
          vertical(edge, bottom),
          vertical(-edge, bottom),
          vertical(-edge, bottom + h),
          vertical(edge, bottom + h),
          0x788f9c,
        );
      b.surface = 0;
      const n = Math.round((edge * 2) / 1.96);
      for (let i = 0; i <= n; i++) {
        const x = u - edge + (2 * edge * i) / n;
        box(
          x,
          bottom + h / 2,
          face - 0.5 * side,
          i % 4 ? 0.067 : 0.113,
          h,
          0.289,
          i % 4 ? 0xb4bfbd : 0x818e91,
        );
      }
      for (let i = 0; i < count; i++) {
        const y = bottom + i * span;
        box(u, y + 0.465, face - 0.424 * side, edge * 2, 0.827, 0.16, 0x3e535b);
        box(u, y + span - 0.21, face - 0.39 * side, edge * 2, 0.41, 0.175, 0x536570);
        box(u, y + 0.88, face - 0.189 * side, edge * 2, 0.091, 0.78, silver);
        box(u, y + span - 0.511, face - 0.255 * side, edge * 2, 0.106, 0.61, 0x849799);
        if (!detail) continue;
        box(u, y + span - 0.799, pane + side * 0.05, edge * 2, 0.071, 0.16, 0xbcd1cc);
        for (let j = 0; j < n; j++) {
          const k = (j * 43 + i * 19) % 5;
          const x = u - edge + (2 * edge * (j + 0.5)) / n;
          // The recessed bays read as a continuous office floor, with
          // reflected ceiling lights and short runs of lowered blinds.
          if (front && j % 3 === 0) {
            b.surface = Display;
            box(
              x,
              y + span - 0.93,
              pane + 0.058,
              0.97,
              0.066,
              0.036,
              (j + i) % 5 === 0 ? 0xb8c2ba : 0xf8dbad,
            );
            b.surface = 0;
          }
          if ((j * 19 + i * 43) % 11 > 3) continue;
          const drop = (0.23 + k * 0.157) * (span - 1.4);
          b.surface = k === 4 ? Display : Glass;
          box(
            x,
            y + span - 0.56 - drop / 2,
            pane + 0.031 * side,
            (edge * 2) / n - 0.22,
            drop,
            0.037,
            k === 4 ? 0xd3bc97 : 0x80949a,
          );
          b.surface = 0;
        }
      }
      for (const s of [-1, 1]) {
        const x = u + (s * w) / 2;
        // #25 has a narrow return on one end and long ribbons on the other.
        const blank = !two && ((front && s < 0) || (!front && s > 0));
        const screen = blank ? d - 6.09 : d - 2.36;
        box(x - s * 0.54, (lower + high) / 2, v, 1.17, high - lower, d, red);
        box(
          u + s * (edge + 0.44),
          (high + lower) / 2,
          face - side * 0.62,
          1.74,
          high - lower,
          1.24,
          red,
        );
        if (blank)
          box(x, (high + lower) / 2, v + side * (d / 2 - 2.69), 0.23, high - lower, 5.4, red);
        for (let j = 0; j < count; j++) {
          const y = bottom + span * (j + 0.48);
          const center = v - (blank ? 2.51 : 0) * side,
            w2 = screen - 0.58;
          glass(x + s * 0.063, y, center, 0.115, span * 0.574, w2, 0x263940);
          // The west phase reads as a horizontal louvre. The east
          // phase uses separated tall openings bounded by deep reveals.
          if (!two) {
            for (let slat = -1; slat <= 1; slat++)
              box(x + s * 0.209, y + slat * 0.62, center, 0.457, 0.102, w2 + 0.03, rail);
            for (let mullion = -2; mullion <= 2; mullion++)
              box(
                x + s * 0.15,
                y,
                center + (w2 * mullion) / 6,
                0.233,
                span * 0.57,
                0.062,
                0x6f5650,
              );
            continue;
          }
          const n = Math.round(w2 / 0.78);
          for (let k = 0; k <= n; k++)
            box(
              x + s * 0.29,
              y,
              center - w2 / 2 + (w2 * k) / n,
              0.66,
              span * 0.59,
              0.284,
              red,
              0.19 * s,
            );
          box(x + s * 0.23, y - span * 0.294, center, 0.63, 0.117, w2 + 0.21, rail);
        }
        if (detail)
          for (let k = 0; k < count; k++)
            box(x + s * 0.055, bottom + k * span, v, 0.051, 0.041, d, 0x843124);
      }
      // Separated roof servicing wells, access and parapet caps.
      box(u, high + 0.038, v, w - 0.81, 0.08, d - 0.8, 0x858c8b);
      for (const s of [-1, 1]) {
        box(u, high + 0.33, v + s * (d / 2 - 0.25), w, 0.657, 0.495, rail);
        box(u, high + 0.672, v + s * (d / 2 - 0.25), w, 0.074, 0.56, 0xd0c9b4);
        box(u + s * (w / 2 - 0.25), high + 0.33, v, 0.45, 0.66, d - 0.94, red);
      }
      for (let i = 0; i < 5; i++) {
        const x = u + (i - 2) * 5.24 + (front ? 11 : -9);
        box(x, high + 0.836, v, 3.7, 1.58, 3.34, 0xc5c5b8);
        const [a, , c] = at(x, 0, v);
        b.pole(a, high + 1.63, c, 1.11, 0.123, 0x33474c, 12);
        for (let j = -3; j <= 3; j++)
          box(x + 0.288 * j, high + 1.766, v, 0.081, 0.086, 1.97, 0x939b96);
      }
    }
    for (let i = -9; i <= 9; i++) {
      const x = i * 1.99;
      b.beam(at(x, high - 0.52, -9.6), at(x, high + 1.24, 0), 0.125, 0.18, silver);
      b.beam(at(x, high + 1.24, 0), at(x, high - 0.52, 9.6), 0.125, 0.18, silver);
      if (i === 9) continue;
      for (const s of [-1, 1]) {
        b.surface = Glass;
        const a = s > 0 ? x + 1.99 : x;
        const c = s > 0 ? x : x + 1.99;
        b.quad(
          at(a, high + 1.19, 0),
          at(c, high + 1.19, 0),
          at(c, high - 0.53, s * 9.6),
          at(a, high - 0.53, s * 9.6),
          0x64909e,
        );
        b.surface = 0;
      }
    }
    if (two) {
      // The second-phase penthouse has a projecting, pencil-thin shade.
      // Keep a service path clear between the rails and the fan bank.
      for (const z of [-5.9, 5.9]) {
        for (let i = -3; i <= 3; i++) {
          const u = 6.36 * i;
          box(u, high + 1.244, z, 0.171, 3.19, 0.161, silver);
          b.beam(at(u, high + 1.68, z), at(u + 1.32, high + 2.78, z), 0.102, 0.117, 0x838a89);
        }
        box(0, high + 2.75, z, 45, 0.188, 0.327, 0x66797b);
        for (let j = -3; j <= 3; j++) {
          const u = 6.36 * j;
          box(u, high + 2.96, z, 6.29, 0.174, 5.18, 0x7f8d90);
          box(u, high + 3.087, z, 6.15, 0.085, 4.98, 0x455b6a);
          if (detail)
            for (const slat of [-2, -1, 0, 1, 2])
              box(u + slat, high + 3.149, z, 0.045, 0.057, 5, 0xc0c6c6);
        }
      }
    }
    if (parts) addSolids(b, at, parts);
    else {
      const x = two ? 18.5 : -21.4,
        y = two ? 22.36 : 31.62,
        v = wings[0]!.v + wings[0]!.d / 2 + 0.22;
      for (const s of [-1, 1]) {
        box(x + s * 9.59, y, v, 1, 9.99, 1.8, red);
        box(x, y + s * 4.49, v, 18.2, 1, 1.8, red);
      }
    }
    interiors(b, o, detail);
    // Landscaped plinth, actual sloping upper faces and a glazed annex below.
    if (two) {
      // Green folds flank the two-storey base, leaving the offset
      // entry completely open. Use the Sculta profile for the rail slope.
      glass(-45.36, 2.69, 26.55, 12, 5.32, 10.91, 0x506c76);
      for (let i = 0; i <= 7; i++) box(-51.27 + i * 1.7, 2.71, 32.06, 0.12, 5.41, 0.21, silver);
      b.surface = Grass;
      box(-45.66, 6.31, 26.55, 11.26, 0.118, 10.66, 0x819858);
      b.surface = 0;
      for (const [ax, bx] of [
        [-30, -39.8],
        [4, 12.7],
        [44.1, 36.2],
      ] as const) {
        for (const v of [21.54, 31.96]) {
          b.beam(at(ax, 1.02, v), at(bx, 7.28, v), 0.113, 0.103, silver);
          for (let j = 0; j <= 8; j++) {
            const f = j / 8;
            box(ax + (bx - ax) * f, 0.51 + 6.26 * f, v, 0.093, 1.03, 0.079, silver);
          }
        }
        // Separate sloped planting strips with low concrete retaining edges.
        for (let i = 0; i < 6; i++) {
          const v = 22.37 + i * 1.73;
          b.beam(at(ax, 0.07, v), at(bx, 6.33, v), 1.49, 0.157, i % 2 ? 0x748d55 : 0x617d46);
          b.beam(at(ax, 0.07, v + 0.79), at(bx, 6.33, v + 0.79), 0.102, 0.263, 0xd1cebb);
        }
      }
      for (const [left, right] of [
        [-51.3, -39.8],
        [12.7, 36.2],
      ] as const) {
        box((left + right) / 2, 7.285, 31.96, right - left, 0.107, 0.121, silver);
        for (let u = left; u <= right; u += 1.65) box(u, 6.8, 31.96, 0.074, 1.02, 0.072, silver);
        for (let i = 0; i < 4; i++)
          box(
            (left + right) / 2,
            6.49,
            22.5 + i * 2.35,
            right - left - 0.4,
            0.33,
            0.72,
            i % 2 ? 0x718c4f : 0x909d56,
          );
      }
      glass(24, 2.66, 26.24, 23.9, 5.24, 10.94, 0x486376);
      for (let i = 0; i <= 14; i++) box(12.1 + i * 1.7, 2.736, 31.8, 0.092, 5.42, 0.158, silver);
      box(24, 2.65, 31.79, 24, 0.16, 0.2, silver);
      b.surface = Grass;
      box(24.37, 6.31, 26.55, 22.94, 0.118, 10.66, 0x719253);
      b.surface = 0;
      for (let i = 0; i < 5; i++) {
        const x = 43.3 - i * 1.67;
        box(x, 0.69 + i * 1.045, 3.67, 1.72, 1.38 + i * 2.09, 30, 0xc4b99c);
        box(x, 1.58 + i * 2.09, 3.67, 1.68, 0.61, 28.4, i % 2 ? 0x71984f : 0xbbac5e);
      }
    } else {
      b.surface = Grass;
      box(24.34, 5.73, 21.66, 48.4, 0.162, 9.52, 0x759044);
      box(-30.5, 5.72, 22.54, 18.26, 0.15, 7.41, 0x6a8d49);
      b.surface = 0;
      glass(37.96, 2.52, 23.47, 26.45, 5.02, 5.87);
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const v = (two ? 60 : 59) + j * 1.3;
        if (j % 2 === 0) box((two ? -7 : 5.2) + s * 6, 0.254, v, 0.24, 0.51, 0.24, 0x414b49);
      }
    }
    // Broad lawn strips, alternating steps and planted cuts frame, but
    // never cross, the pedestrian route from the gates to reception.
    const mark = marker;
    for (const side of [-1, 1]) {
      const edge = side < 0 ? -45 : 44,
        inner = o.door + side * 6.08,
        len = Math.abs(edge - inner);
      const u = (edge + inner) / 2;
      b.surface = Grass;
      box(u, 0.061, 65.8, len, 0.045, 33.9, two ? 0x719644 : 0x829450);
      b.surface = 0;
      for (let i = 0; i < 5; i++) {
        const v = 50 + i * 6.86;
        box(u, 0.119, v, len - 0.54, 0.07, 1.12, 0xd4cdbc);
        if (Math.abs(v - 60) > 6)
          for (let j = 0; j < Math.floor(len / 5.1); j++)
            box(
              inner + side * (j * 5.1 + 2.65),
              0.218,
              v + 2.25,
              4.83,
              0.395,
              1.08,
              j % 4 ? 0x749144 : 0x889e55,
            );
      }
      box(inner, 0.147, 65.8, 0.319, 0.206, 33.9, 0xcccac4);
      for (let i = 0; i < 4; i++) {
        const q = inner - side * 1.18,
          v = 52 + i * 9.15;
        box(q, 0.514, v, 0.211, 1.03, 0.211, 0x35423f);
        b.surface = Display;
        box(q, 1.06, v, 0.248, 0.193, 0.248, 0xfbe3b9);
        b.surface = 0;
      }
    }
    box(mark, 1.144, two ? 60 : 59, 9.46, 2.27, 0.542, 0x263839);
    box(mark, 0.21, two ? 60 : 59, 10.28, 0.46, 1.87, 0x758543);
    for (const [x, z] of trees) {
      b.pole(x, 0.085, z, 0.576, 0.33, 0x85785f, 8);
      b.pole(x, 0.411, z, 0.478, 0.08, 0x4c482a, 8);
    }
  }
  return {
    id: o.id,
    name: o.name,
    x: o.x,
    z: o.z,
    radius: 105,
    spawn: [...point(o, gap, 94), o.angle, 0.218],
    exclude: [rect(o, 0, 0, 87, 53)],
    openSpace: [rect(o, 0, 33, 140, 124)],
    solid,
    trees,
    signs,
    lettering: signage,
    draw,
    paving(b, white, detail) {
      const { box } = frame(b, o.x, o.z, o.angle);
      b.surface = 40;
      box(0, 0.019, 26, 115, 0.024, 111, white ? 0xeeeeea : 0xbab5a6);
      for (const s of [-1, 1]) {
        box(o.door + s * 3.34, 0.043, 50, 0.315, 0.012, 51.38, white ? 0xe2e2e1 : 0x736959);
        for (let i = 0; i < 14; i++)
          box(
            o.door + s * 3.34,
            0.052,
            47 + i * 2,
            0.312,
            0.016,
            0.331,
            white ? 0xdddddd : tone(red, 1.3),
          );
      }
      b.surface = 0;
      if (detail && !white) dropOff(b, o);
    },
  };
}
export const phaseOne = campus(offices["ms-25"]);
export const phaseTwo = campus(offices["ms-26"]);
