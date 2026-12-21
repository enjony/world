import { CatmullRomCurve3, Vector3 } from "three";
import { Form, type XYZ } from "./nature-geometry";

const axis = new Vector3(0, 0, 1);
const ink = "#1d2228";
const sides = [-1, 1];
function glance(b: Form, start: number, x: number, y: number, a: number) {
  const pivot = new Vector3(x, y, 0);
  b.pose(start, (p) => p.sub(pivot).applyAxisAngle(axis, a).add(pivot));
}
function eye(b: Form, x: number, y: number, z: number, r: number, ring?: string) {
  for (const s of sides) {
    if (ring) b.oval(ring, x, y, z * s, r * 1.48, r * 1.48, r * 0.63);
    b.oval("#121015", x, y, (z + r * 0.31) * s, r, r, r * 0.69);
    b.oval("#fffcf1", x + r * 0.29, y + r * 0.28, (z + r * 0.89) * s, 0.23 * r, 0.23 * r, 0.14 * r);
  }
}

export function egret(high: boolean, at: XYZ, yaw: number) {
  const b = new Form(high);
  for (const s of sides) {
    const z = 0.027 * s,
      x = 0.029 * s;
    b.twig("#394250", [x, 0, z], [x - 0.032, 0.12, z], 0.005);
    b.twig("#343943", [x - 0.032, 0.12, z], [0, 0.25, z], 0.006, 0.009);
    for (const d of [-1, 0, 1])
      b.twig(
        "#d5b443",
        [x, 0.004, z],
        [x + 0.047 - Math.abs(d) * 0.009, 0.002, z + d * 0.023],
        0.0036,
        0.001,
      );
    b.twig("#c5a13d", [x, 0.004, z], [x - 0.019, 0, z], 0.003, 0.001);
  }
  b.oval("#f0f0e9", 0, 0.256, 0, 0.142, 0.065, 0.058, 0.15);
  for (const s of sides) {
    b.oval("#fdfff7", -0.023, 0.267, s * 0.038, 0.111, 0.052, 0.026, 0.22);
    for (let j = 0; j < 6; j++)
      b.oval(
        j % 2 ? "#e8eae8" : "#f5f5f0",
        -0.098 + j * 0.012,
        0.237 + j * 0.008,
        s * (0.034 + 0.004 * j),
        0.076,
        0.009,
        0.009,
        0.32 + 0.02 * j,
      );
  }
  const neck = new CatmullRomCurve3(
    [
      [0.065, 0.268, 0, 0.048],
      [0.113, 0.29, 0, 0.046],
      [0.141, 0.338, 0, 0.03],
      [0.125, 0.39, 0, 0.023],
      [0.091, 0.441, 0, 0.018],
      [0.087, 0.484, 0, 0.018],
      [0.108, 0.515, 0, 0.02],
      [0.14, 0.534, 0, 0.024],
    ].map(([x, y, , radius]) => new Vector3(x, y, radius)),
  );
  b.sweep(
    "#fffef8",
    neck.getPoints(high ? 24 : 14).map(({ x, y, z }) => [x, y, 0, z]),
  );
  const head = b.end;
  b.oval("#fffcf3", 0.145, 0.537, 0, 0.045, 0.028, 0.026, -0.055);
  b.sweep("#2d3440", [
    [0.17, 0.535, 0, 0.011],
    [0.199, 0.532, 0, 0.008],
    [0.283, 0.522, 0, 0],
  ]);
  b.sweep("#58605c", [
    [0.17, 0.53, 0, 0.006],
    [0.274, 0.522, 0, 0],
  ]);
  eye(b, 0.157, 0.543, 0.025, 0.0049, "#e0ba60");
  glance(b, head, 0.116, 0.522, -0.36);
  return b.mesh("小白鹭", at, yaw, (t) => 0.48 + 0.44 * Math.sin(t * 1.52) * Math.cos(t * 0.51));
}

export function grebe(high: boolean, at: XYZ, yaw: number, phase: number) {
  const b = new Form(high);
  b.oval("#a5947f", 0, 0.017, 0, 0.102, 0.041, 0.052, -0.04);
  b.oval("#604c42", -0.01, 0.036, 0, 0.09, 0.028, 0.05, -0.07);
  for (const s of sides) {
    b.oval("#c5ac91", -0.008, 0.023, s * 0.038, 0.072, 0.023, 0.018, -0.08);
    for (let i = 0; i < 5; i++)
      b.oval(
        i % 2 ? "#7a6653" : "#91765f",
        -0.051 + i * 0.013,
        0.04,
        s * 0.046,
        0.035,
        0.009,
        0.009,
        0.18,
      );
  }
  b.sweep("#916551", [
    [0.049, 0.035, 0, 0.034],
    [0.064, 0.069, 0, 0.024],
    [0.063, 0.103, 0, 0.02],
  ]);
  b.oval("#d6b48d", 0.083, 0.076, 0, 0.012, 0.029, 0.014, -0.08);
  const head = b.end;
  b.oval("#b08557", 0.067, 0.106, 0, 0.032, 0.027, 0.024, -0.1);
  b.oval("#483629", 0.063, 0.12, 0, 0.03, 0.016, 0.021, -0.06);
  b.sweep("#544336", [
    [0.085, 0.109, 0, 0.009],
    [0.123, 0.103, 0, 0],
  ]);
  b.oval("#f4d890", 0.091, 0.105, 0, 0.006, 0.004, 0.011);
  eye(b, 0.076, 0.113, 0.023, 0.0037, "#bf894d");
  glance(b, head, 0.063, 0.094, -0.35);
  return b.mesh(
    "小䴙䴘",
    at,
    yaw,
    (t) => 0.47 + 0.44 * Math.sin(phase + 1.75 * t) * Math.sin(0.91 * t),
  );
}

// The four passerines have different proportions as well as distinct plumage.
// Coordinates are relative to the toes; the perch and lower leg share that point.
const colors = {
  wagtail: ["#e4e3da", "#65727f", "#303842", "#22252a", "#303039", "#e7e6dd", 1.22],
  redstart: ["#e0803b", "#6d6b67", "#403a38", "#bebcb4", "#bb5326", "#f2eee1", 1],
  whiteEye: ["#e8e2bf", "#84973f", "#617d36", "#a0ae43", "#5c6e32", "#859644", 0.76],
  bulbul: ["#d5d1b7", "#8b894f", "#737542", "#28272b", "#595536", "#a3a169", 1.32],
} as const;
export type Songbird = keyof typeof colors;

export function songbird(high: boolean, species: Songbird, at: XYZ, yaw: number) {
  const b = new Form(high);
  const [belly, back, wing, cap, tail, bar, size] = colors[species];
  const wagtail = species === "wagtail",
    red = species === "redstart",
    green = species === "whiteEye";
  const body = wagtail ? 0.055 : 0.05,
    rise = wagtail ? 0.13 : 0.38;
  for (const s of sides) {
    const z = s * 0.007;
    b.twig(ink, [0.007, 0, z], [-0.005, body - 0.028, z], 0.00145);
    b.twig("#433837", [-0.005, body - 0.028, z], [0.003, body - 0.013, z], 0.0017);
    for (const toe of [-1, 1])
      b.twig("#49372d", [0.007, 0.001, z], [0.007 + toe * 0.011, -0.001, z + 0.003], 0.001, 0.0005);
  }
  const tip = wagtail ? -0.105 : green ? -0.073 : -0.089;
  const bottom = wagtail ? 0.036 : red ? 0.045 : 0.016;
  for (const s of sides) {
    b.sweep(
      tail,
      [
        [tip, bottom, s * 0.007, 0],
        [tip + 0.006, bottom + 0.001, s * 0.006, 0.002, 0.005],
        [-0.031, body - 0.008, s * 0.004, 0.005, 0.006],
      ],
      6,
    );
    if (wagtail)
      b.twig("#edeade", [tip + 0.004, bottom, s * 0.012], [-0.034, body - 0.009, s * 0.01], 0.0013);
  }
  b.oval(belly, 0, body, 0, 0.036, 0.02, 0.018, rise);
  b.oval(back, -0.006, body + 0.008, 0, 0.035, 0.014, 0.017, rise);
  for (const s of sides) {
    b.oval(wing, -0.012, body + 0.002, s * 0.014, 0.034, 0.012, 0.007, rise);
    for (let i = 0; i < 3; i++)
      b.oval(
        i === 1 ? bar : wing,
        -0.024,
        body - 0.005 + i * 0.003,
        s * 0.018,
        0.025,
        0.0024,
        0.002,
        rise + 0.08,
      );
    b.oval(
      bar,
      -0.009,
      body + 0.004,
      s * 0.0205,
      red ? 0.011 : 0.007,
      0.004,
      0.0017,
      red ? 0.44 : 1.12,
    );
  }
  const x = wagtail ? 0.032 : 0.024,
    y = body + (wagtail ? 0.014 : 0.026),
    head = b.end;
  b.oval(
    wagtail ? "#f7f5ea" : red ? "#393437" : green ? "#b5bb49" : "#f4f0de",
    x,
    y,
    0,
    0.018,
    0.016,
    0.015,
  );
  b.oval(cap, x - 0.002, y + 0.007, 0, 0.017, 0.011, 0.014);
  if (wagtail) {
    b.oval(ink, x - 0.001, y - 0.012, 0, 0.013, 0.012, 0.013);
    b.oval("#faf9ed", x + 0.009, y + 0.008, 0, 0.01, 0.009, 0.013);
  }
  for (const s of sides) {
    if (!green) b.oval(ink, x - 0.002, y + 0.001, 0.014 * s, 0.015, 0.004, 0.002, 0.02);
    if (species === "bulbul")
      b.oval("#fcf8ea", x - 0.011, y + 0.009, 0.011 * s, 0.009, 0.006, 0.003, 0.92);
  }
  b.sweep(
    ink,
    [
      [x + 0.013, y, 0, 0.0045],
      [x + 0.031, y - 0.002, 0, 0],
    ],
    7,
  );
  eye(b, x + 0.004, y + 0.002, 0.015, 0.00265, green ? "#fffef5" : "#4c4135");
  glance(b, head, x - 0.009, y - 0.007, 0.36);
  const mesh = b.mesh(
    species,
    at,
    yaw,
    (t) => 0.42 + 0.32 * Math.sin(1.56 * t + yaw) + 0.2 * Math.sin(3.64 * t),
  );
  mesh.scale.setScalar(size);
  return mesh;
}

export function kite(high: boolean, at: XYZ, yaw: number, bank: number) {
  const b = new Form(high);
  b.oval("#514036", 0.023, 0, 0, 0.21, 0.066, 0.064, 0.04);
  b.oval("#81644f", 0.195, 0.029, 0, 0.066, 0.056, 0.054, -0.16);
  b.sweep("#40372f", [
    [0.237, 0.019, 0, 0.022],
    [0.278, 0.007, 0, 0.012],
    [0.27, -0.01, 0, 0],
  ]);
  eye(b, 0.212, 0.041, 0.049, 0.008, "#b48953");
  for (let j = -5; j <= 5; j++) {
    const x = -0.316 - (0.058 * Math.abs(j)) / 5,
      z = j * 0.022;
    b.sweep(
      j % 2 ? "#54443a" : "#645044",
      [
        [x, -0.01, z, 0],
        [x + 0.025, -0.01, z, 0.009, 0.015],
        [-0.08, 0, j * 0.006, 0.012, 0.018],
      ],
      6,
    );
  }
  for (const s of sides) {
    const start = b.end;
    b.sweep(
      "#58483d",
      [
        [0.009, 0.005, s * 0.029, 0.039, 0.108],
        [-0.034, 0.028, s * 0.163, 0.033, 0.145],
        [-0.014, 0.055, s * 0.32, 0.028, 0.14],
        [0.014, 0.06, s * 0.425, 0.023, 0.125],
        [0.022, 0.037, s * 0.54, 0.018, 0.108],
        [-0.005, 0.026, s * 0.657, 0.009, 0.079],
        [-0.038, 0.026, s * 0.707, 0],
      ],
      high ? 14 : 9,
    );
    for (let j = 0; j < 10; j++) {
      const t = j / 9,
        z = 0.085 + t * 0.342;
      const x = -0.134 - 0.039 * Math.sin(t * 3.4) + 0.009 * t,
        y = 0.013 + 0.106 * z;
      b.sweep(
        j % 2 ? "#493b32" : "#584238",
        [
          [x - 0.027, y - 0.009, z * s, 0],
          [x - 0.018, y - 0.007, z * s, 0.008, 0.021],
          [x + 0.058, y, z * s, 0.015, 0.024],
          [x + 0.149, y + 0.004, (z + 0.024) * s, 0],
        ],
        6,
      );
    }
    for (let j = 0; j < 7; j++) {
      const f = j / 6,
        x = 0.034 - 0.175 * f,
        z = 0.698 + 0.043 * Math.sin(f * 4.3);
      b.sweep(
        j % 2 ? "#3a302b" : "#473931",
        [
          [0.104 - 0.164 * f, 0.045, 0.419 * s, 0.012, 0.027],
          [0.072 - 0.165 * f, 0.03, 0.582 * s, 0.015, 0.028],
          [x + 0.009, 0.022, s * z, 0.006, 0.014],
          [x - 0.011, 0.029, s * (z + 0.036), 0],
        ],
        6,
      );
    }
    const shoulder = new Vector3(1, 0, 0);
    b.pose(start, (p) => p.applyAxisAngle(shoulder, s * 0.36));
  }
  const mesh = b.mesh("黑鸢", at, yaw, (t) => {
    const phase = t + yaw;
    return (
      0.12 +
      0.1 * Math.sin(2 * phase) +
      0.68 * Math.max(0, Math.sin(phase * 0.81)) ** 7 * (0.5 + 0.5 * Math.sin(phase * 14.5))
    );
  });
  mesh.rotation.order = "YXZ";
  mesh.rotation.x = bank;
  return mesh;
}
