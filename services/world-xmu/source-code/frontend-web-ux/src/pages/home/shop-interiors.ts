import * as T from "three";
import type { Campus } from "./campus";
import { Finishes, lettering } from "./interior-finish";
import { partition } from "./stairwell";
import { walks } from "./walk-surfaces";
import type { Unit } from "./public-places";

const steel = "#536666",
  oak = "#ae774e",
  ivory = "#eee7d5";
const tins = [
  "#c75939",
  "#edc575",
  "#47736a",
  "#dee5d1",
  "#6799ad",
  "#eda94d",
  "#be604c",
  "#92a860",
];

function attendant(c: Campus, x: number, z: number, cashier = false) {
  const floor = walks(c);
  floor.attendants.push({ ...c.project(x, z), angle: c.axis, y: c.base!, cashier });
  floor.wall(c, x, z, 0.56, 0.55, c.base!, c.base! + 1.79);
}

// One instanced profile for the whole bank of fridges. Keep the cap,
// paper bands and a bright shoulder even at low resolution.
function bottle(c: Campus): T.BufferGeometry {
  const cache = c.scene.userData;
  if (!cache.drink) {
    const profile = [
      [0, 0],
      [0.4, 0],
      [0.5, 0.047],
      [0.5, 0.64],
      [0.45, 0.72],
      [0.19, 0.84],
      [0.19, 0.91],
      [0.241, 0.91],
      [0.241, 1],
      [0, 1],
    ];
    const form = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      c.high ? 8 : 6,
    );
    const mat = new T.MeshPhongMaterial({ specular: "#b8cacd", shininess: 38 });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying float drinkY;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ndrinkY = position.y;",
        );
      shader.fragmentShader =
        "varying float drinkY;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      float band=step(.25,drinkY)*step(drinkY,.593);
      float stripe=step(.37,drinkY)*step(drinkY,.46);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.87,.72),.86*band-.79*stripe);
      if (drinkY>.725 && drinkY<.91) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.83,.89),.74);
      `,
        );
    };
    form.userData.finish = mat;
    cache.drink = form;
  }
  return cache.drink;
}

function shelves(c: Campus, x: number, z: number, seed: number) {
  const n = c.high ? 16 : 11;
  const length = 3;
  walks(c).wall(c, x, z, 0.91, length, c.base!, c.base! + 1.64);
  c.box(x, 0.74, z, 0.098, 1.46, length, steel);
  for (const s of [-1, 1]) {
    c.box(x, 0.82, z + s * 1.48, 0.89, 1.64, 0.075, ivory);
    c.box(x, 1.25, z + s * 1.53, 0.78, 0.31, 0.026, seed % 2 ? "#b55137" : "#36776d");
  }
  for (let row = 0; row < 4; row++) {
    const y = 0.16 + row * 0.367;
    c.box(x, y, z, 0.9, 0.065, length, ivory);
    for (let i = 0; i < n; i++) {
      const k = seed + row * 5 + Math.floor(i / 3) * 3,
        px = z + ((i + 0.5) / n - 0.5) * 2.8;
      const h = 0.17 + 0.039 * (k % 4);
      c.box(x, y + 0.035 + h / 2, px, 0.76, h, 2.58 / n, tins[k % 8]!);
      if (i % 4 === 0) c.box(x, y - 0.006, px, 0.925, 0.064, 0.111, "#fcd886");
      if (c.high) c.box(x, y + 0.036 + h * 0.6, px, 0.769, 0.053, 2.14 / n, ivory);
    }
  }
}

// Refrigerated cabinets have a lit canopy and a recessed shelf behind
// the door. The continuous footprint keeps the player out of the cases.
function cooler(c: Campus, skin: Finishes, x: number, z: number, n: number, color: string) {
  const w = n * 1.19;
  partition(c, [x - w / 2, x + w / 2, z - 0.51, z - 0.45], 0, 2.24, steel);
  walks(c).wall(c, x, z, w, 1, c.base!, c.base! + 2.26);
  // A bumper under the handles gives shoulders and the close camera clearance.
  partition(c, [x - w / 2, x + w / 2, z + 0.48, z + 0.78], 0, 0.195, steel);
  c.box(x, 0.16, z + 0.79, w, 0.04, 0.036, "#adb6b0");
  for (const s of [-1, 1]) c.box(x + (s * w) / 2, 1.11, z, 0.094, 2.22, 1, steel);
  for (let r = 0; r < 5; r++) {
    const y = 0.2 + r * 0.37;
    c.box(x, y, z, w, 0.055, 0.95, "#98aca7");
    const perDoor = c.high ? 11 : 9;
    const stock = bottle(c);
    for (let j = 0; j < n * perDoor; j++) {
      const k = Math.floor(j / 5) + 3 * r + (x > 0 ? 2 : 0);
      const h = 0.215 + 0.024 * (k % 4),
        size = 0.079 + 0.005 * (k % 5);
      const u = x + ((j + 0.5) / (n * perDoor) - 0.5) * w;
      if ((j * 17 + 11 * r) % 37 !== 2)
        c.add(stock, u, y + 0.028, z + 0.333, size, h, size, tins[k % 8]!);
      if (c.high) c.add(stock, u, y + 0.028, z + 0.157, size, h, size, tins[k % 8]!);
      if (j % perDoor === 2) c.box(u, y, z + 0.493, 0.184, 0.068, 0.019, "#ffe298");
    }
  }
  skin.window(c, x - w / 2, x + w / 2, z + 0.51, 0.12, 2.07, 1.2);
  for (let i = 1; i < n; i++) {
    const at = x - w / 2 + (w * i) / n - 0.075;
    c.box(at, 1.165, z + 0.64, 0.037, 0.69, 0.064, "#b5bbb5");
    for (const y of [0.843, 1.491]) c.box(at, y, z + 0.594, 0.042, 0.041, 0.138, steel);
  }
  c.box(x, 2.2, z, w + 0.13, 0.32, 1.12, color);
  c.box(x, 2.026, z + 0.381, w - 0.16, 0.041, 0.094, "#fff5cd");
  lettering(c, "冷 藏  ·  饮 品", x, 2.2, z + 0.572, 2.11, 0.258, color);
}

export function market(c: Campus, skin: Finishes, unit: Unit) {
  const { u, color } = unit,
    s = unit.brand === "market" ? 1 : -1;
  for (const [i, x] of [-5.93, -3, 3, 5.93].entries()) {
    if (x * s > 4) continue;
    shelves(c, u + x, -6.39, i * 3 + (s > 0 ? 3 : 6));
  }
  // Centre a full glass door on the aisle. The two neighbouring
  // cases join it at the sides, with no blind gap at eye height.
  cooler(c, skin, u, -9.86, 5, color);
  for (const side of [-1, 1]) cooler(c, skin, u + side * 4.866, -9.86, 3, color);
  const x = u + s * 6.5;
  partition(c, [x - 1.37, x + 1.37, -5.91, -5.05], 0, 0.97, oak);
  c.box(x, 1, -5.48, 2.87, 0.094, 1.02, "#ddcdb6");
  attendant(c, x - s * 0.31, -6.26, true);
  c.box(x, 1.22, -5.48, 0.095, 0.32, 0.15, steel);
  c.box(x, 1.41, -5.48, 0.64, 0.43, 0.072, steel);
  c.box(x, 1.42, -5.435, 0.56, 0.35, 0.021, "#9aaeb4");
  lettering(c, "收银", x, 0.67, -5.034, 1.03, 0.34, color);
  for (const offset of [-4.5, 0, 4.5]) {
    const x = u + offset;
    const text = offset === 0 ? "日用百货" : offset * s > 0 ? "结账出口" : "休闲食品";
    c.box(x, 2.49, -7.05, 1.82, 0.405, 0.076, color);
    for (const edge of [-1, 1]) c.box(x + edge * 0.67, 2.88, -7.05, 0.018, 0.4, 0.018, steel);
    lettering(c, text, x, 2.49, -7, 1.62, 0.33, color);
  }
  for (const j of [0, 1, 2]) {
    c.box(u + s * (7.81 - j * 0.034), 0.22 + j * 0.094, -4.1, 0.62, 0.21, 0.45, color);
    c.box(u + s * (7.81 - j * 0.034), 0.34 + j * 0.094, -4.1, 0.65, 0.04, 0.48, ivory);
  }
}

function kiosk(c: Campus, x: number, z: number, color: string) {
  partition(c, [x - 0.54, x + 0.54, z - 0.5, z + 0.38], 0, 1.97, "#d2d8d8");
  c.box(x, 1.3, z + 0.4, 0.75, 0.61, 0.066, steel);
  c.box(x, 1.32, z + 0.44, 0.61, 0.39, 0.035, "#618aa0");
  c.box(x, 0.87, z + 0.47, 0.87, 0.1, 0.35, steel);
  c.box(x, 0.65, z + 0.407, 0.42, 0.062, 0.052, "#344443");
  c.box(x, 1.85, z + 0.43, 1, 0.24, 0.056, color);
  lettering(c, "自助服务", x, 1.85, z + 0.47, 0.89, 0.205, color);
}

export function bank(c: Campus, skin: Finishes, { u, color, brand, sign }: Unit) {
  const accent = brand === "ccb" ? "#4e789c" : brand === "icbc" ? "#ab4a3d" : "#994d5b";
  partition(c, [u - 4.5, u + 4.5, -8.53, -7.72], 0, 0.95, "#bb9875");
  c.box(u, 0.98, -8.11, 9.26, 0.085, 1, ivory);
  c.box(u, 0.72, -7.706, 9, 0.091, 0.047, accent);
  c.box(u, 2.84, -8.28, 9.3, 0.28, 1.26, color);
  skin.window(c, u - 4.5, u + 4.5, -8.16, 1.24, 2.71, 3);
  // Glazed end panels separate the public lobby from the staff area.
  for (const side of [-1, 1]) {
    const x = u + side * 4.5;
    partition(c, [x - 0.076, x + 0.076, -10.76, -8.13], 0, 2.76, "#d8d9cf");
    c.box(x, 2.79, -9.413, 0.22, 0.23, 2.73, steel);
  }
  const active = brand === "icbc" ? 1 : -1;
  for (const offset of [0, active * 3]) attendant(c, u + offset, -8.95);
  for (const z of [-5.49, -5.59]) c.box(u, 0.018, z, 7.36, 0.01, 0.057, "#d39f45");
  lettering(c, "自 助 服 务", u - 6.2, 2.43, -10.54, 2.1, 0.36, color);
  // Behind the actual glass give the bank a readable name and a
  // recessed timber band. Keep the employee and sight line clear.
  c.box(
    u,
    1.63,
    -10.61,
    8.77,
    2.98,
    0.14,
    brand === "boc" ? "#e7ddd1" : brand === "ccb" ? "#d0dddf" : "#e4d8c2",
  );
  c.box(u, 0.62, -10.49, 8.72, 1.24, 0.13, accent);
  c.box(u, 1.26, -10.48, 8.73, 0.064, 0.14, "#ceac70");
  for (const side of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const x = u + side * (3.35 + k * 0.146);
      c.box(x, 1.57, -10.39, 0.073, 3, 0.094, brand === "ccb" ? "#657988" : "#9d7959");
    }
  lettering(c, sign, u, 2.078, -10.49, 3.1, 0.448, "transparent", color);
  lettering(c, "等 候 区", u + 6.2, 2.63, -10.31, 1.87, 0.316, color);
  for (let i = -1; i <= 1; i++) {
    const x = u + i * 3;
    c.box(x - 1.49, 1.86, -8.18, 0.116, 1.74, 0.77, "#e3d9c5");
    lettering(c, "0" + (i + 2) + "    服 务 窗 口", x, 2.49, -8.04, 1.94, 0.34, color);
    c.box(x + 0.64, 1.25, -8.47, 0.51, 0.38, 0.09, "#505653");
    c.box(x + 0.64, 1.07, -8.49, 0.086, 0.132, 0.109, steel);
    c.box(x, 1.03, -7.974, 0.632, 0.022, 0.41, steel);
    c.box(x - 0.737, 1.037, -7.866, 0.342, 0.033, 0.25, color, 0.16);
    c.box(x - 0.737, 1.058, -7.866, 0.321, 0.013, 0.237, ivory, 0.16);
    c.box(x - 0.702, 1.074, -7.875, 0.023, 0.018, 0.181, steel, 0.3);
    c.box(x + 0.791, 1.132, -7.854, 0.148, 0.214, 0.092, steel);
    for (let j = 0; j < 4; j++)
      c.box(x + 0.791, 1.077 + j * 0.039, -7.805, 0.105, 0.015, 0.009, "#adb4ab");
    c.box(x + 0.791, 1.222, -7.802, 0.039, 0.014, 0.014, i === -active ? "#dd5931" : "#88c69c");
    c.box(x, 0.49, -7.08, 0.52, 0.088, 0.52, accent);
    c.box(x, 0.24, -7.08, 0.17, 0.48, 0.17, steel);
    walks(c).wall(c, x, -7.08, 0.55, 0.55, c.base!, c.base! + 0.56);
  }
  for (const side of [-1, 1]) {
    kiosk(c, u - 6.33 + side * 0.67, -9.83, color);
    const x = u + 5.62,
      z = -5.92 + side * 0.75;
    walks(c).wall(c, x, z, 3.22, 0.71, c.base!, c.base! + 0.92);
    c.box(x, 0.31, z, 3.23, 0.088, 0.35, steel);
    for (const end of [-1, 1]) c.box(x + end * 1.19, 0.18, z, 0.15, 0.38, 0.44, steel);
    for (let j = -2; j <= 2; j++) {
      c.box(x + j * 0.65, 0.46, z, 0.61, 0.107, 0.54, "#859393");
      c.box(x + j * 0.65, 0.73, z + 0.26, 0.61, 0.49, 0.088, "#667c81", 0, 0, 0.11);
    }
  }
  c.box(u + 6.4, 1.65, -10.41, 2.98, 1.33, 0.11, "#b49d7c");
  for (let i = -1; i <= 1; i++) {
    c.box(u + 6.4 + i * 0.93, 1.66, -10.34, 0.8, 1.12, 0.04, ivory);
    c.box(u + 6.4 + i * 0.93, 1.99, -10.31, 0.63, 0.138, 0.04, accent);
    for (let j = 0; j < 4; j++)
      c.box(u + 6.4 + i * 0.93, 1.75 - j * 0.12, -10.31, 0.61, 0.043, 0.04, "#998e80");
  }
}
