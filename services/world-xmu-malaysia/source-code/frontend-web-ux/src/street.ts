import { Vector3 } from "three";
import { gateRows, gateCars, railSpans } from "./forecourt";
import {
  cornerBed,
  cornerCars,
  cornerFence,
  cornerRows,
  parking,
  parked,
  visitorRows,
  northRows,
} from "./districts";
import { Model, Finish as F, frames, zinc, type Paint } from "./kit";
import { along, distance, rise, type XYZ } from "./survey";

const fleet = [
  0xe7e7e3, 0x30424f, 0xbbbfc2, 0xd2d4cd, 0x772019, 0x343336, 0xece9da, 0x849198, 0xe8b440,
];
// Body colours identified along the east parking aisles. The chart
// uses a brighter yellow and red than the walk in tropical daylight.
const bodyColours = {
  white: 0xf5f4ed,
  graphite: 0x313339,
  slate: 0x53606b,
  blue: 0x233249,
  red: [0xad201b, 0xe42528],
  gold: [0xf4cb58, 0xffec8b],
} as const;
const rubber: Paint = [0x231f20, 0x33343b],
  windowBlue: Paint = [0x19262c, 0x324153];

const trim: Paint = [0x14191e, 0x33343b],
  bright = 0xc4cacc;
const belt = (z: number) => 0.93 - 0.04 * z;
const shoulder = (z: number) => 0.806 - 0.034 * z;

// The cabin, flanks and bumper corners share the same shoulder line. Keep
// glints and the denser circular sidewalls in the pedestrian-distance batches.
function car(hatch: boolean) {
  const body = new Model(),
    fixed = new Model(),
    detail = new Model();
  const primer = 0xffffff;
  const roof = hatch ? 1.517 : 1.413;
  const boot = hatch ? -1.848 : -1.532,
    hood = hatch ? 1.182 : 1.101;
  const back = hatch ? -1.322 : -0.869,
    front = hatch ? 0.409 : 0.286;
  // Face a thin inlaid strip toward the visible side of its host panel.
  function strip(a: XYZ, b: XYZ, width: number, paint: Paint, normal: XYZ) {
    const d = new Vector3(...normal)
      .cross(new Vector3(...b).sub(new Vector3(...a)))
      .setLength(width * 0.5);
    const p = (q: XYZ, k: number): XYZ => [q[0] + k * d.x, q[1] + k * d.y, q[2] + k * d.z];
    detail.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1), paint, F.Steel);
  }
  const dark = 0x23282f;
  const axle = 1.306;

  for (const s of [-1, 1]) {
    const pt = (x: number, y: number, z: number): XYZ => [s * x, y, z];
    const pane = (y: number, z: number) => pt(0.844 - 0.305 * (y - belt(z)), y, z);
    const sill = (z: number) => pane(belt(z), z);
    const edge = (z: number) => pt(0.9, shoulder(z), z);
    function face(a: XYZ, b: XYZ, c: XYZ) {
      body.face(a, s > 0 ? b : c, s > 0 ? c : b, primer, F.Steel);
    }
    function quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, paint?: Paint, material = F.Steel) {
      const m = paint === undefined ? body : fixed;
      if (s > 0) m.quad(a, b, c, d, paint ?? primer, material);
      else m.quad(a, d, c, b, paint ?? primer, material);
    }
    // Curved wheel openings cut through the lower panels. The tyres sit
    // behind the lips, with the dark underbody recessed between the axles.
    for (const z of [-axle, axle]) {
      const lo = z < 0 ? -1.848 : z - 0.458,
        hi = z > 0 ? 1.848 : z + 0.458;
      const a = edge(lo),
        b = edge(hi);
      const arc = [
        pt(z < 0 ? 0.869 : 0.878, 0.245, lo),
        pt(0.878, 0.245, z - 0.363),
        pt(0.898, 0.432, z - 0.345),
        pt(0.908, 0.574, z - 0.254),
        pt(0.911, 0.661, z - 0.132),
        pt(0.912, 0.687, z),
        pt(0.911, 0.661, z + 0.132),
        pt(0.908, 0.574, z + 0.254),
        pt(0.898, 0.432, z + 0.345),
        pt(0.878, 0.245, z + 0.363),
        pt(z > 0 ? 0.869 : 0.878, 0.245, hi),
      ];
      for (let i = 0; i < 10; i++) face(i < 5 ? a : b, arc[i + 1]!, arc[i]!);
      face(a, b, arc[5]!);
      // Recessed tread, rolled sidewall, cut rim and a brushed hub.
      const point = (angle: number, x: number, r: number) =>
        pt(x, 0.317 + r * Math.cos(angle), z + r * Math.sin(angle));
      const spoke = (a: XYZ, b: XYZ, c: XYZ, d: XYZ, paint: Paint) => {
        if (s > 0) detail.quad(a, b, c, d, paint, F.Steel);
        else detail.quad(a, d, c, b, paint, F.Steel);
      };
      const steps = 20;
      for (let i = 0; i < steps; i++) {
        const t = (s * i * 2 * Math.PI) / steps,
          u = (s * (i + 1) * 2 * Math.PI) / steps;
        const a = point(t, 0.867, 0.317),
          b = point(u, 0.867, 0.317);
        fixed.quad(point(t, 0.673, 0.317), point(u, 0.673, 0.317), b, a, rubber, F.Slate);
        fixed.face(pt(0.874, 0.317, z), a, b, rubber, F.Slate);
        detail.quad(a, b, point(u, 0.894, 0.216), point(t, 0.894, 0.216), 0x29282b, F.Slate);
        detail.quad(
          point(t, 0.894, 0.216),
          point(u, 0.894, 0.216),
          point(u, 0.907, 0.183),
          point(t, 0.907, 0.183),
          bright,
          F.Steel,
        );
      }
      const spokes = hatch ? 6 : 8;
      for (let i = 0; i < spokes; i++) {
        const t = (i * 2 * Math.PI) / spokes,
          u = t + (2 * Math.PI) / spokes;
        const tip = point(t, 0.916, 0.188),
          root = point(t, 0.921, 0.044);
        spoke(point(t - 0.125, 0.902, 0.199), tip, root, point(t - 0.4, 0.912, 0.041), 0x92999f);
        spoke(tip, point(t + 0.081, 0.906, 0.195), point(t + 0.423, 0.912, 0.041), root, bright);
        const a = point(t, 0.924, 0.061),
          b = point(u, 0.924, 0.061);
        detail.face(pt(0.931, 0.317, z), s > 0 ? a : b, s > 0 ? b : a, zinc, F.Steel);
      }
    }
    const span = axle - 0.458;
    quad(edge(-span), edge(span), pt(0.878, 0.245, span), pt(0.878, 0.245, -span));
    quad(sill(boot), sill(hood), edge(hood), edge(boot));
    if (boot > -1.848) quad(sill(-1.848), sill(boot), edge(boot), edge(-1.848));
    quad(sill(hood), sill(1.848), edge(1.848), edge(hood));
    // A rising belt and tapered pillars frame reflective side windows.
    const c = pane(roof - 0.09, back),
      b = pane(roof - 0.047, -0.275),
      a = pane(roof - 0.084, front);
    const rearSide = boot + (hatch ? 0.319 : 0.448);
    const pillar = pane(roof - 0.047 - ((0.09 - 0.047) * 0.091) / (-0.275 - back), -0.366);
    quad(c, pillar, sill(-0.307), sill(rearSide), windowBlue, F.Glass);
    quad(pillar, b, sill(-0.197), sill(-0.307), trim);
    quad(b, a, sill(hood - 0.086), sill(-0.197), windowBlue, F.Glass);
    face(a, sill(hood), sill(hood - 0.086));
    face(c, sill(rearSide), sill(boot));
    const crown = (y: number, z: number) => pt(0.599, y, z);
    const rc = crown(roof - 0.024, back + 0.07),
      rb = crown(roof, -0.275),
      ra = crown(roof - 0.019, front - 0.072);
    quad(rc, rb, b, c);
    quad(rb, ra, a, b);
    // The two raked screens continue into the bonnet and boot. Reflect
    // the winding at the rear, including the wraparound lamp corners.
    for (const sign of [-1, 1]) {
      const nose = sign === 1;
      const z = nose ? hood : boot,
        top = nose ? a : c,
        base = sill(z);
      const v = (x: number, y: number, w: number) => pt(x, y, w * sign);
      const quarter = sill(1.848 * sign),
        lip = edge(1.848 * sign);
      const panel = (p: XYZ, q: XYZ, r: XYZ, t: XYZ, paint?: Paint, material = F.Steel) => {
        if (nose) quad(p, q, r, t, paint, material);
        else quad(p, t, r, q, paint, material);
      };
      const glassFoot = pt(0.772, base[1] + 0.026, z + sign * 0.045);
      const glassHead = pt(top[0] * s - 0.065, top[1] + 0.035, top[2]);
      const centreFoot = pt(0, base[1] + 0.026, z + sign * 0.045);
      const centreHead = pt(0, top[1] + 0.035, top[2]);
      panel(centreFoot, glassFoot, glassHead, centreHead, windowBlue, F.Glass);
      panel(glassFoot, base, top, glassHead);
      const cap = nose ? ra : rc;
      panel(centreHead, glassHead, cap, pt(0, cap[1], cap[2]));
      if (nose) face(glassHead, top, cap);
      else face(glassHead, cap, top);
      const H = nose ? 0.784 : 1.004;
      const A = v(0, H, 2.129),
        B = v(0.496, H - 0.009, 2.106),
        C = v(0.781, H - 0.002, 2.034);
      panel(A, B, glassFoot, centreFoot);
      panel(B, C, quarter, glassFoot);
      if (base[2] !== quarter[2]) {
        if (nose) face(quarter, base, glassFoot);
        else face(quarter, glassFoot, base);
      }
      const L = nose ? 0.63 : 0.822;
      const D = v(0, L, 2.169),
        E = v(0.409, L, 2.148),
        G = v(0.79, L + 0.032, 2.074);
      const mid = v(0, 0.46, 2.183),
        bend = v(0.502, 0.46, 2.163),
        corner = v(0.807, 0.47, 2.062);
      const K = v(0, 0.234, 2.11),
        M = v(0.533, 0.236, 2.092),
        N = v(0.776, 0.247, 2.004);
      const lamp = nose ? 0x454f59 : 0x831017;
      panel(D, E, B, A, nose ? trim : undefined);
      panel(E, G, C, B, lamp);
      panel(G, lip, quarter, C, nose ? 0x919294 : 0xb81312);
      panel(mid, bend, E, D);
      panel(bend, corner, G, E);
      panel(corner, v(0.869, 0.245, 1.848), lip, G);
      panel(K, M, bend, mid, nose ? trim : undefined);
      panel(M, N, corner, bend);
      const rocker = v(0.869, 0.245, 1.848);
      if (nose) face(N, rocker, corner);
      else face(N, corner, rocker);
      const look: XYZ = [0, 0, sign];
      const chrome = (p: XYZ, q: XYZ, w: number, col: Paint) => strip(p, q, w, col, look);
      const reflector = nose ? 0xe8ebef : 0xe9311c;
      chrome(v(0.466, L + 0.018, 2.14), v(0.786, L + 0.059, 2.073), 0.024, reflector);
      strip(
        v(0.786, L + 0.059, 2.073),
        v(0.858, L + 0.094, 1.934),
        0.026,
        nose ? 0xf4a941 : reflector,
        [s, 0, sign],
      );
      chrome(
        v(0.508, H - 0.018, 2.116),
        v(0.778, H - 0.014, 2.049),
        0.015,
        nose ? bright : reflector,
      );
      // Lamp optics are passive reflectors. Parked cars stay unlit.
      const lens = (a: number, r: number) =>
        v(
          0.605 + Math.cos(a) * r,
          L + 0.086 + Math.sin(a) * r,
          2.11 - 0.222 * Math.cos(a) * r - 0.24 * Math.sin(a) * r,
        );
      if (nose) {
        for (let i = 0; i < 12; i++) {
          const t = (i * s * Math.PI) / 6,
            u = t + (s * Math.PI) / 6;
          detail.face(
            v(0.605, L + 0.086, 2.122),
            lens(t, 0.039),
            lens(u, 0.039),
            0xc6d4dc,
            F.Steel,
          );
        }
      } else chrome(v(0.527, 0.912, 2.13), v(0.721, 0.923, 2.082), 0.043, 0xebba9d);
      const foot = pt(0.769, base[1] + 0.034, z + sign * 0.048);
      const head = pt(top[0] * s - 0.061, top[1] + 0.039, top[2] + sign * 0.003);
      const rake: XYZ = [0, 1, sign];
      strip(foot, head, 0.026, trim, rake);
      if (s > 0) {
        strip([-foot[0], foot[1], foot[2]], foot, 0.035, trim, rake);
        strip([-head[0], head[1], head[2]], head, 0.029, trim, rake);
      }
      if (nose) {
        strip(
          pt(0.06, base[1] + 0.051, z + 0.033),
          pt(0.674, base[1] + 0.086, z - 0.031),
          0.016,
          trim,
          rake,
        );
        strip(
          pt(0.496, H - 0.002, 2.106),
          pt(0.762, base[1] + 0.033, z + 0.054),
          0.007,
          zinc,
          [0, 1, 0],
        );
        chrome(pt(0.55, 0.366, 2.14), pt(0.777, 0.371, 2.057), 0.095, dark);
        chrome(pt(0.626, 0.36, 2.142), pt(0.724, 0.36, 2.106), 0.031, bright);
      } else {
        chrome(v(0.404, 0.827, 2.154), v(0.39, 0.491, 2.177), 0.009, dark);
        chrome(v(0.493, 0.417, 2.166), v(0.754, 0.417, 2.068), 0.032, 0xa11113);
      }
    }
    // A swept housing with an inset backward-facing mirror. Keep the
    // extremities inside the original mirror reach of 1.078 metres.
    const mirror = (angle: number, r: number, d: number) => {
      const x = 0.104 * r * Math.cos(angle);
      return pt(
        0.945 + x - d * 0.16,
        0.982 + 0.055 * r * Math.sin(angle),
        hood - 0.352 + d + x * 0.16,
      );
    };
    for (let i = 0; i < 10; i++) {
      const t = (s * i * Math.PI) / 5,
        u = t + (s * Math.PI) / 5;
      const rear = mirror(t, 1, 0),
        next = mirror(u, 1, 0);
      const lip = mirror(t, 0.83, 0.065),
        other = mirror(u, 0.83, 0.065);
      const glass = mirror(t, 0.827, -0.003),
        rim = mirror(u, 0.827, -0.003);
      detail.quad(rear, next, other, lip, dark, F.Steel);
      detail.face(mirror(t, 0, 0.09), lip, other, 0x46494e, F.Steel);
      detail.quad(next, rear, glass, rim, trim, F.Slate);
      detail.face(mirror(t, 0, -0.005), rim, glass, windowBlue, F.Glass);
    }
    const line = (p: XYZ, q: XYZ, w = 0.009, paint: Paint = frames) =>
      strip(p, q, w, paint, [s, 0, 0]);
    line(pt(0.884, 0.268, -0.94), pt(0.884, 0.268, 0.94), 0.054, dark);
    line(
      pt(0.851, belt(rearSide), rearSide),
      pt(0.851, belt(hood - 0.089), hood - 0.089),
      0.021,
      trim,
    );
    const out = (p: XYZ): XYZ => [p[0] + s * 0.005, p[1], p[2]];
    line(out(c), out(b), 0.024, trim);
    line(out(b), out(a), 0.024, trim);
    line(out(c), out(sill(rearSide)), 0.023, trim);
    line(out(a), out(sill(hood - 0.086)), 0.023, trim);
    for (const z of [-0.252, 0.837]) {
      line(pt(0.885, 0.294, z - 0.01), pt(0.905, shoulder(z), z));
      line(pt(0.905, shoulder(z), z), pt(0.849, belt(z), z));
    }
    line(pt(0.904, shoulder(-1.276), -1.276), pt(0.849, belt(-1.29), -1.29));
    line(pt(0.916, 0.671, -1.247), pt(0.904, shoulder(-1.276), -1.276));
    for (const z of [-1.034, -0.067]) {
      line(
        pt(0.91, shoulder(z) - 0.026, z - 0.084),
        pt(0.91, shoulder(z) - 0.032, z + 0.084),
        0.04,
        dark,
      );
      line(
        pt(0.916, shoulder(z) - 0.02, z - 0.08),
        pt(0.916, shoulder(z) - 0.026, z + 0.08),
        0.026,
        bright,
      );
    }
  }
  const roofPanel = (z0: number, y0: number, z1: number, y1: number) =>
    body.quad(
      [-0.599, y0, z0],
      [0.599, y0, z0],
      [0.599, y1, z1],
      [-0.599, y1, z1],
      primer,
      F.Steel,
    );
  roofPanel(front - 0.072, roof - 0.019, -0.275, roof);
  roofPanel(-0.275, roof, back + 0.07, roof - 0.024);
  const bar = (y: number, z: number, width: number, height: number, paint: Paint) =>
    strip([-width / 2, y, z], [width / 2, y, z], height, paint, [0, 0, Math.sign(z)]);
  for (const s of [-1, 1]) bar(0.527, s * 2.19, 0.49, 0.13, 0x15171a);
  for (const y of [0.658, 0.707, 0.747])
    bar(y, 2.175 - (y - 0.63) * 0.239, 0.84 + (y - 0.658), 0.012, zinc);
  for (const y of [0.301, 0.35, 0.399]) bar(y, 2.123 + (y - 0.234) * 0.31, 0.964, 0.012, 0x505557);
  bar(0.744, -2.18, 0.642, 0.026, bright);
  bar(0.298, -2.149, 1.102, 0.04, dark);
  const name = hatch ? "hatch" : "sedan";
  return {
    hood,
    paint: body.panelPart(name, 0.91),
    fixed: fixed.panelPart(name + "-glass", 0.43),
    detail: detail.panelPart(name + "-trim", 0.43),
  };
}

function cornerDetail(m: Model) {
  const post: Paint = [0xe8e6de, 0xf0ece8];
  for (let i = 1; i < cornerFence.length; i++) {
    const a = cornerFence[i - 1]!,
      b = cornerFence[i]!,
      w = distance(a, b),
      n = Math.round(w / 2.56);
    m.frame(along(a, b));
    m.box(0, 0.128, 0, w, 0.256, 0.225, post, F.Granite);
    m.box(0, 2.112, 0, w, 0.079, 0.071, post, F.Steel);
    for (let j = 0; j < n + (i === 1 ? 1 : 0); j++) {
      const x = w * (0.5 - j / n);
      m.box(x, 1.121, 0, 0.148, 2.242, 0.148, post, F.Steel);
      m.tier(1);
      m.box(x, 0.207, 0, 0.305, 0.414, 0.303, post, F.Granite);
      m.tier(0);
    }
    m.tier(2);
    m.box(0, 1.189, 0, w, 1.885, 0.009, 0x505557, F.Wire);
  }
  for (let i = 1; i < cornerBed.length; i++) {
    const a = cornerBed[i - 1]!,
      b = cornerBed[i]!;
    m.frame(along(a, b));
    m.tier(1);
    m.box(0, 0.072, 0, distance(a, b) + 0.044, 0.144, 0.188, 0xd6d3c8, F.Granite);
  }
  for (const { frame, slots, side, width } of cornerRows) {
    m.frame(frame);
    m.tier(2);
    for (let j = 0; j < slots.length; j++)
      m.box((j + 0.5) * width, 0.058, 1.68 * side, 1.67, 0.116, 0.193, 0xbebeb2, F.Granite);
  }
}

function gateParking(m: Model) {
  const stone: Paint = [0xc7c0b5, 0xcdcdc3];
  for (const { bays, back } of gateRows) {
    for (const bay of bays) {
      m.frame(bay);
      m.tier(2);
      m.box(0, 0.063 - rise, 1.95, 1.68, 0.126, 0.193, stone, F.Granite);
    }
    for (let i = 1; i < back.length; i++) {
      const a = back[i - 1]!,
        b = back[i]!;
      m.frame(along(a, b));
      m.tier(1);
      m.box(0, 0.067 - rise, 0, distance(a, b) + 0.043, 0.142, 0.162, stone, F.Granite);
    }
  }
  // White posts line the lawn between the loop and the outer road.
  // Thin wire panels use the same minified mesh as the east fence.
  for (const { frame, length } of railSpans) {
    m.frame(frame);
    const sections = Math.round(length / 3.06);
    m.box(0, 0.068 - rise, 0, length, 0.157, 0.163, stone, F.Granite);
    m.box(0, 2.073 - rise, 0, length, 0.063, 0.074, stone, F.Steel);
    m.tier(1);
    m.box(0, 1.108 - rise, 0, length, 1.91, 0.009, 0x4f544c, F.Wire);
    for (let i = 0; i <= sections; i++) {
      const x = length * (i / sections - 0.5);
      m.box(x, 1.067 - rise, 0, 0.134, 2.174, 0.134, stone, F.Granite);
    }
  }
}

export function parkingDetail(m: Model) {
  gateParking(m);
  cornerDetail(m);
  for (const { slots } of northRows) {
    for (const f of slots.slice(1, -1)) {
      m.frame(f);
      m.tier(2);
      m.box(0, 0.058, 1.69, 1.67, 0.116, 0.193, 0xbebeb2, F.Granite);
    }
  }
  // The conference bays have short white kerbs along the bed and narrow
  // paint strokes. Give the strokes enough separation for the long view.
  for (const { frame, slots, width } of visitorRows) {
    m.frame(frame);
    m.tier(1);
    for (let i = 0; i <= slots.length; i++)
      m.box(i * width, 0.008, 0, 0.157, 0.021, 5.03, 0xfffaf2, F.Granite);
    for (const sign of [-1, 1])
      m.box(
        (width * slots.length) / 2,
        0.015,
        sign * 2.52,
        width * slots.length,
        0.038,
        0.1,
        0xfbf5ea,
        F.Granite,
      );
  }
  // Leave the crossing ends flush for pedestrians. Between them, low
  // paired kerbs retain the beds and concrete wheel stops face the bays.
  for (const { bed, bays, at, kind } of parking) {
    for (let i = 1; i < bed.length; i++) {
      const a = bed[i - 1]!,
        b = bed[i]!;
      m.frame(along(a, b));
      m.tier(1);
      for (const s of [-1, 1])
        m.box(0, 0.068, s * 0.7, distance(a, b) + 0.018, 0.136, 0.157, 0xd6d3c8, F.Granite);
    }
    for (const bay of bays) {
      m.frame(bay);
      m.tier(2);
      m.box(0, 0.058, at - 1.67, 1.67, 0.116, 0.193, 0xbebeb2, F.Granite);
      if (kind === "pair") m.box(0, 0.058, 1.67 - at, 1.67, 0.116, 0.193, 0xbebeb2, F.Granite);
    }
  }
  // Build each profile once. Vary only the stamped panels with the fleet
  // paint, retaining the shared glass, rubber and reflective lens materials.
  const hatch = car(true),
    sedan = car(false);
  for (const [index, bay] of parked.entries()) {
    const { paint, fixed, detail, hood } = index % 3 === 0 ? hatch : sedan;
    const corner = cornerCars.indexOf(bay);
    const color =
      corner < 0
        ? fleet[(index * 7 + Math.floor(index / 4)) % fleet.length]!
        : [0xe8b440, 0x343336, 0xe7e7e3, 0x58626e][corner]!;
    m.frame(bay);
    const y = gateCars.includes(bay) ? -rise : 0;
    m.instance(paint, bay.colour ? bodyColours[bay.colour] : color, F.Steel, y);
    m.instance(fixed, undefined, F.Steel, y);
    m.box(0, y + 0.47, 0, 1.494, 0.49, 4.035, rubber, F.Slate);
    m.tier(2);
    m.instance(detail, undefined, F.Steel, y);
    for (const s of [-1, 1])
      m.box(s * 0.866, y + 0.956, hood - 0.293, 0.135, 0.035, 0.067, trim, F.Steel);
  }
}
