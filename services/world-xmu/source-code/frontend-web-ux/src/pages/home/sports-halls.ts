import { poolStairs, redStairs } from "./landmark-stairs";
import { terrainHeight } from "./relief";
import { type Campus, disk, roof } from "./campus";

// The two halls appear on the illustrated campus plan but have no OSM
// footprints here. Locations, orientation and dimensions are estimates.
const white = "#e8e5da",
  metal = "#bcbcb3",
  glass = "#384951";
const brick = "#a35d50",
  pale = "#d0c7bc";

function mingpei(c: Campus) {
  c.lot = "明培体育馆";
  c.place(-1140, -234, -0.42);
  c.solid(0, 0, 42, 29.4, 13.3);
  c.box(0, 6.55, 0, 42, 13.1, 29.4, white);
  c.box(0, 13.24, 0, 43.6, 0.36, 36.2, "#655044");
  c.add(roof, 0, 15, 0, 21.85, 3.3, 18.2, "#c56b56");
  // Recessed concourse, projecting upper bowl and slit windows.
  for (const s of [-1, 1]) {
    c.box(0, 4.15, 16.3 * s, 42, 0.42, 3.8, white);
    c.box(0, 4.82, 18.1 * s, 42, 1.38, 0.32, white);
    c.box(0, 9.36, 16.38 * s, 42, 0.46, 4.87, white, 0, 0, -s * 0.49);
    c.box(0, 10.54, 16.24 * s, 42.6, 1.05, 4.24, white);
    c.box(0, 11.51, 16.02 * s, 42, 0.96, 3.32, glass);
    c.box(0, 12.7, 16.17 * s, 42.62, 1.53, 4.42, white);
    for (let i = -9; i <= 9; i++) {
      c.box(i * 2.2, 9.12, 16.38 * s, 0.13, 0.24, 4.66, pale, 0, 0, -s * 0.49);
      c.box(i * 2.2, 11.5, 17.7 * s, 0.1, 1.02, 0.16, metal);
    }
    for (const x of [-21, 21]) {
      c.box(x, 6.8, 15.5 * s, 1.14, 13.6, 5.9, white);
      c.box(x, 4.6, 18.42 * s, 1.13, 9.57, 1.24, white, 0, 0, -s * 0.28);
      c.solid(x, 17.2 * s, 1.14, 5.2, 9);
    }
    for (const x of [-13, -6.5, 0, 6.5, 13]) {
      c.box(x, 4.48, 16.34 * s, 0.56, 8.96, 0.66, white);
      c.solid(x, 16.34 * s, 0.56, 0.66, 9);
    }
    for (let j = -7; j <= 7; j++) {
      c.box(j * 1.3, 1.72, 14.78 * s, 1.2, 3.44, 0.23, glass);
      c.box(j * 1.3, 6.46, 14.78 * s, 1.2, 2.45, 0.23, glass);
    }
    for (let j = -3; j <= 3; j++) {
      c.box(s * 21.02, 2.35, j * 3.65, 0.17, 1.92, 3.05, glass);
      c.box(s * 21.02, 11.42, j * 3.65, 0.17, 1.04, 3.48, glass);
    }
    c.box(21.31 * s, 4.14, 0, 0.87, 0.37, 29.41, white);
  }
  c.sign("明 培 体 育 馆", 0, 4.82, 18.29, 12.8, 1.34, "#dfddd2", "#78632e");
  if (!c.scene.userData.recordLot) redStairs(c);
  // Wide paired red flights with a landing at mid-height.
  for (const x of [-14.4, 14.4]) {
    for (let flight = 0; flight < 2; flight++) {
      const z = 26.36 - 4.12 * flight;
      for (let j = 0; j < 12; j++) {
        const h = ((flight * 12 + j + 1) * 4.36) / 24;
        c.box(x, h / 2, z - j * 0.29 - 0.145, 7.6, h, 0.295, "#944b39");
      }
      c.box(x, 2.18 * (flight + 1) - 0.14, z - 3.8, 7.6, 0.28, 0.67, "#944b39");
      for (const s of [-1, 1]) {
        c.box(x + 3.91 * s, 1.5 + flight * 2.18, z - 1.74, 0.38, 1.09, 4.24, white, 0, 0, 0.56);
        c.box(x + 3.91 * s, 2.58 + flight * 2.18, z - 3.8, 0.38, 1.09, 0.67, white);
      }
    }
  }
}

function pool(c: Campus) {
  c.base = terrainHeight(-1240, -150);
  c.lot = "王清明游泳馆";
  // Local +z faces the road and courts. The curved canopy and stairs are
  // along the far side, behind the elevated open-air pool.
  c.place(-1240, -150, Math.PI / 2 - 0.54);
  c.solid(0, 0, 44, 22, 10);
  if (!c.scene.userData.recordLot) poolStairs(c);
  c.box(0, 4.8, 0, 44, 9.6, 22, brick);
  c.box(0, 5.39, 11.04, 43.92, 9.32, 0.19, glass);
  c.box(0, 10.28, 10.72, 44.25, 0.62, 1.45, white);
  for (const s of [-1, 1]) {
    // The approach is almost parallel to the street elevation. The panes
    // sit close to the external face of the fins, behind narrow reveals.
    c.box(14.44 * s, 5.25, 11.52, 14.84, 10.22, 0.87, glass);
    for (let j = 0; j < 7; j++) {
      const x = s * (7.78 + j * 2.29);
      const h = 11.15 + 2.6 * (x / 22) ** 2;
      c.box(x, h / 2, 11.43, 0.94, h, 1.46, brick);
      c.box(x, 0.92, 11.96, 0.94, 1.97, 0.74, brick, 0, 0, -0.31);
      for (const y of [4.6, 8]) c.box(x, y, 11.45, 0.98, 0.22, 1.51, pale);
    }
    c.box(s * 21.9, 7.1, 11.05, 1.32, 14.2, 2.2, brick);
    c.box(s * 22, 9.72, 0, 0.94, 0.53, 22, white);
    for (let j = -4; j <= 4; j++) {
      c.box(s * 22.04, 5.31, j * 2.12, 0.19, 7.6, 1.28, glass);
      c.box(s * 22.17, 4.68, j * 2.12 + 0.88, 0.44, 9.36, 0.46, brick);
      c.box(s * 22.12, 4.55, j * 2.12, 0.21, 0.53, 1.54, brick);
    }
    // Round brick stairs supporting the masts at both ends.
    const x = s * 21;
    c.add(disk, x, 5.03, -9.76, 2.53, 10.06, 2.53, brick);
    c.add(disk, x, 10.23, -9.76, 2.61, 0.43, 2.61, white);
    c.solid(x, -9.76, 4.85, 4.86, 10.45);
    c.add(disk, x, 15.44, -9.76, 0.137, 10.39, 0.137, metal);
    c.add(roof, x, 14.86, -9.76, 2.87, 1.66, 2.87, white, Math.PI / 4);
    // Terminate the two stays inside the 2.61 m radius stair tower cap.
    for (const k of [-1, 1])
      c.box(x, 15.44, -9.76 + k * 1.15, 0.07, 10.48, 0.07, metal, 0, 0, -k * 0.221);
  }
  c.box(0, 7.85, 11.47, 14.68, 3.64, 1.38, brick);
  c.box(0, 3.39, 11.28, 10.06, 6.78, 0.35, glass);
  for (let j = -4; j <= 4; j++) c.box(j * 1.22, 3.35, 11.5, 0.105, 6.7, 0.13, metal);
  for (const s of [-1, 1]) c.box(s * 5.84, 3.05, 11.71, 1.51, 6.1, 1.05, pale);
  c.box(0, 4.85, 11.92, 10.7, 1.52, 0.99, pale);
  c.sign("王 清 明 游 泳 馆", 0, 4.85, 12.44, 9.75, 1.43, "#d0c7bc", "#9b742a");
  // The overhead reference shows ten lane markings with T ends. The
  // compact in-game site leaves less room than a regulation swimming pool.
  c.box(0, 9.63, 0, 43.93, 0.15, 21.91, pale);
  c.box(0, 9.74, 2.85, 29.4, 0.12, 12.5, "#49b9d2");
  for (let j = 0; j < 10; j++) {
    const z = 2.85 + (j - 4.5) * 1.25;
    c.box(0, 9.823, z, 26.9, 0.036, 0.13, "#1d607c");
    for (const s of [-1, 1]) c.box(13.45 * s, 9.823, z, 0.13, 0.036, 0.61, "#1d607c");
  }
  for (const s of [-1, 1]) {
    c.box(14.97 * s, 9.79, 2.85, 0.53, 0.19, 13.19, white);
    c.box(0, 9.79, 2.85 + 6.48 * s, 29.42, 0.19, 0.46, white);
  }
  const arch = (x: number) => 10.51 + 4.71 * (1 - (x / 22) ** 2);
  const fascia = (x: number) => 11.72 + 3.02 * (x / 22) ** 2;
  for (let x = -22; x < 22; x += 2) {
    const y = arch(x),
      v = arch(x + 2);
    const pitch = Math.atan2(v - y, 2);
    c.box(x + 1, (y + v) / 2, -7.72, Math.hypot(2, v - y) + 0.026, 0.26, 8.11, white, 0, pitch);
    const f = fascia(x),
      g = fascia(x + 2);
    c.box(
      x + 1,
      (f + g) / 2,
      11.99,
      Math.hypot(2, g - f) + 0.03,
      1.52,
      0.71,
      white,
      0,
      Math.atan2(g - f, 2),
    );
    // Triangular webs between the upper and lower chords of the truss.
    for (const z of [-3.9, -11.43]) {
      c.box(x + 1, (y + v) / 2 + 1.28, z, Math.hypot(2, v - y) + 0.08, 0.14, 0.14, white, 0, pitch);
      const rise = v - y + (x % 4 === 0 ? 1.28 : -1.28);
      c.box(
        x + 1,
        (y + v) / 2 + 0.64,
        z,
        Math.hypot(2, rise),
        0.11,
        0.11,
        white,
        0,
        Math.atan2(rise, 2),
      );
    }
  }
}

export function sportsHalls(c: Campus) {
  const base = c.base;
  c.base = terrainHeight(-1140, -234);
  mingpei(c);
  pool(c);
  c.place();
  c.lot = "";
  c.base = base;
}
