import * as T from "three";
import { enamel } from "./details";
import { addAerodynamics, addLighting } from "./sport-trim";
import { Panels, type Point, type Surfaces } from "./sport-panels";

// Cross-sections in metres along the chassis, front to rear (-Z to +Z).
// Z, half-width, wheel-arch crest, centreline height, half-width of the canopy.
const stations = [
  [-2.3, 0.73, 0.502, 0.484, 0.44],
  [-2.23, 0.864, 0.584, 0.513, 0.48],
  [-2.06, 0.956, 0.702, 0.565, 0.51],
  [-1.87, 0.993, 0.778, 0.617, 0.54],
  [-1.44, 1.012, 0.857, 0.683, 0.616],
  [-1.14, 0.997, 0.834, 0.74, 0.694],
  [-1.02, 0.984, 0.821, 0.805, 0.704],
  [-0.72, 0.957, 0.786, 0.982, 0.68],
  [-0.33, 0.934, 0.759, 1.17, 0.613],
  [-0.12, 0.929, 0.759, 1.219, 0.595],
  [0.23, 0.935, 0.78, 1.229, 0.588],
  [0.49, 0.95, 0.8, 1.193, 0.587],
  [0.78, 0.979, 0.844, 1.104, 0.576],
  [1.07, 1.015, 0.91, 1.001, 0.545],
  [1.4, 1.04, 0.96, 0.903, 0.514],
  [1.8, 1.022, 0.935, 0.853, 0.513],
  [2.09, 0.988, 0.901, 0.849, 0.558],
  [2.23, 0.935, 0.864, 0.863, 0.624],
  [2.286, 0.81, 0.819, 0.822, 0.65],
];
const loft = new T.CubicInterpolant(
  new Float32Array(stations.map((r) => r[0]!)),
  new Float32Array(stations.flatMap((r) => r.slice(1))),
  4,
);
function frame(z: number) {
  const f = loft.evaluate(z);
  const w = f[0]!,
    crest = f[1]!,
    roof = f[2]!,
    rail = f[3]!;
  const d = Math.min(Math.abs(z + 1.42), Math.abs(z - 1.4));
  const arch = d <= 0.40601 ? 0.37 + Math.sqrt(Math.max(0, 0.406 ** 2 - d ** 2)) : 0.145;
  const waist = Math.max(crest - 0.123, arch + 0.036);
  const sculpt = Math.max(0, 1 - (z / 0.95) ** 2);
  // Blend a raised fender into the bonnet. Even at maximum suspension clearance
  // the top of the wheel liner must stay below the painted outer skin.
  const front = 1 - T.MathUtils.smoothstep(Math.abs(z + 1.42), 0.24, 0.65);
  const flare = (h: number, fall: number) => T.MathUtils.lerp(h, Math.max(h, crest - fall), front);
  const base = flare(Math.min(crest - 0.009, roof - 0.037), 0.014);
  const lip = Math.max(arch + 0.004, 0.149);
  const section: [number, number][] = [
    [0, roof],
    [rail * 0.54, roof - 0.009],
    [rail * 0.87, flare(roof - 0.022, 0.144)],
    [rail, flare(roof - 0.043, 0.073)],
    [rail + 0.04, flare(roof - 0.063, 0.042)],
    [0.79 * w, base],
    [0.815 * w, base - 0.004],
    [0.889 * w, crest - 0.003],
    [0.931 * w, crest],
    [0.967 * w, crest - 0.014],
    [0.993 * w, Math.max(crest - 0.056, arch + 0.061)],
    [w, waist],
    [w * 0.992 - 0.017 * sculpt, waist * 0.74 + lip * 0.26],
    [w * 0.967 - 0.043 * sculpt, waist * 0.34 + lip * 0.66],
    [w * 0.958, lip + 0.025],
    [w * 0.964, lip],
    [0.654, lip],
    [0.614, 0.144],
    [0, 0.144],
  ];
  return section;
}

function shell(s: Surfaces) {
  // Use closely spaced stations on the cut-outs so the wheel wells stay circular.
  const samples = new Set(stations.map((row) => row[0]!));
  for (let i = 1; i < 90; i++) samples.add(-2.3 + (4.586 * i) / 90);
  for (const axle of [-1.42, 1.4]) {
    for (let i = 0; i <= 32; i++) samples.add(axle + 0.406 * Math.cos((Math.PI * i) / 32));
    for (const sign of [-1, 1]) samples.add(axle + sign * 0.407);
  }
  for (const z of [-1.089, -1.0, -0.226, 0.456, 1.015, 1.302]) samples.add(z);
  const offsets = Array.from(samples).sort((a, b) => a - b);
  const sections = offsets.map(frame);
  for (const side of [-1, 1]) {
    const rows = sections.map((row, i) => row.map(([x, y]): Point => [side * x, y, offsets[i]!]));
    function surface(band: number, z: number) {
      if (band < 3 && z >= -1.089 && z < 1.302)
        return z >= -0.226 && z < 0.456 ? s.carbon : s.glass;
      if (band === 4 && z >= -1 && z < 1.015) return s.glass;
      if (band === 5 && z >= -1 && z < 1.015) return s.carbon;
      if (band >= 15) return s.black;
      return s.red;
    }
    // Share normals across each continuous stamped panel, but keep sharp panel gaps.
    for (const [from, to] of [
      [0, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 11],
      [11, 15],
      [15, 16],
      [16, 18],
    ] as const) {
      if (from === 0 && side < 0) continue;
      let start = 0;
      for (let i = 1; i < rows.length; i++) {
        const material = surface(from, offsets[start]!);
        if (i < rows.length - 1 && surface(from, offsets[i]!) === material) continue;
        // Join the centreline so the sky reflection crosses the windscreen continuously.
        const strip = rows.slice(start, i + 1).map((r) => {
          const half = r.slice(from, to + 1);
          if (from !== 0) return half;
          return half
            .slice(1)
            .reverse()
            .map(([x, y, z]): Point => [-x, y, z])
            .concat(half);
        });
        material.grid(strip, side < 0);
        start = i;
      }
    }
    for (const end of [rows[0]!, rows.at(-1)!]) s.red.face(end);
  }
}

// Interpolate on the actual bonnet, including the raised front fenders.
function top(x: number, z: number, lift: number): Point {
  const row = frame(z);
  for (let i = 1; i <= 10; i++) {
    const [a, h] = row[i - 1]!,
      [b, k] = row[i]!;
    if (Math.abs(x) <= b) return [x, T.MathUtils.lerp(h, k, (Math.abs(x) - a) / (b - a)) + lift, z];
  }
  return [x, row[10]![1] + lift, z];
}

export function coachwork(car: T.Group) {
  const s: Surfaces = {
    red: new Panels(),
    glass: new Panels(),
    black: new Panels(),
    carbon: new Panels(),
    metal: new Panels(),
    rear: new Panels(),
    white: new Panels(),
    brake: new Panels(),
  };
  shell(s);
  addAerodynamics(s, top);
  addLighting(s, top);
  const paint = new T.MeshPhongMaterial({ color: 0xe11615 });
  const glass = new T.MeshPhongMaterial({ color: 0x091520 });
  enamel(paint, false);
  enamel(glass, true);
  s.red.finish(car, "Sculpted body", paint);
  s.glass.finish(car, "Canopy", glass);
  s.black.finish(
    car,
    "Intakes and liners",
    new T.MeshPhongMaterial({ color: 0x080c13, shininess: 6, specular: 0x090a0b }),
  );
  s.carbon.finish(
    car,
    "Aero package",
    new T.MeshPhongMaterial({
      color: 0x343c47,
      emissive: 0x10151c,
      specular: 0x545862,
      shininess: 58,
    }),
  );
  s.metal.finish(
    car,
    "Machined accents",
    new T.MeshPhongMaterial({ color: 0x88939e, specular: 0xffffff, shininess: 64 }),
  );
  s.white.finish(
    car,
    "Daytime running lights",
    new T.MeshBasicMaterial({ color: 0xe2f6ff, toneMapped: false }),
  );
  s.rear.finish(
    car,
    "Tail light blades",
    new T.MeshBasicMaterial({ color: 0xff2019, toneMapped: false }),
  );
  const brake = new T.MeshBasicMaterial({ color: 0x9e1015, toneMapped: false });
  s.brake.finish(car, "Stop lights", brake);
  return (braking: boolean) => brake.color.setHex(braking ? 0xff4430 : 0x9e1015);
}
