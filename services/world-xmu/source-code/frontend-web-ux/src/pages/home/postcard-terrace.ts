import * as T from "three";
import { type Campus, post, round } from "./campus";
import { branch, hedge, palm, shadeTree } from "./postcard-garden";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";

function flag(c: Campus, x: number, z: number) {
  const h = 17.2;
  c.add(post, x, h / 2, z, 0.103, h, 0.103, "#c4c3bc");
  c.add(round, x, h, z, 0.145, 0.145, 0.145, "#d8b657");
  c.box(x, 0.17, z, 1.27, 0.44, 1.27, "#ccc4ac");
  c.solid(x, z, 1.22, 1.22, 0.4);
  c.solid(x, z, 0.21, 0.21, h);
  // The five stars follow the national flag construction grid, 30 × 20.
  const cloth = document.createElement("canvas");
  cloth.width = 300;
  cloth.height = 200;
  const ctx = cloth.getContext("2d")!;
  ctx.fillStyle = "#de2910";
  ctx.fillRect(0, 0, 300, 200);
  ctx.fillStyle = "#ffde00";
  for (const [u, v, r] of [
    [5, 5, 3],
    [10, 2, 1],
    [12, 4, 1],
    [12, 7, 1],
    [10, 9, 1],
  ] as const) {
    const angle = r === 3 ? -Math.PI / 2 : Math.atan2(5 - v, 5 - u);
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = angle + (j * Math.PI) / 5,
        ray = r * (j % 2 ? 3.82 : 10);
      ctx.lineTo(u * 10 + ray * Math.cos(a), v * 10 + ray * Math.sin(a));
    }
    ctx.fill();
  }
  const map = new T.CanvasTexture(cloth);
  map.colorSpace = T.SRGBColorSpace;
  const clothGeometry = new T.PlaneGeometry(3.72, 2.48, 18, 4);
  const pos = clothGeometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 1.86,
      y = pos.getY(i);
    pos.setXYZ(i, u, y - 0.064 * u * u, 0.096 * u * Math.sin(2.74 * u + 0.3 * y));
  }
  clothGeometry.computeVertexNormals();
  const mesh = new T.Mesh(clothGeometry, new T.MeshLambertMaterial({ map, side: T.DoubleSide }));
  const point = c.project(x, z);
  mesh.position.set(point.x, h - 1.45 + (c.base ?? terrainHeight(point.x, point.z)), point.z);
  mesh.rotation.y = c.axis + 0.45;
  mesh.castShadow = true;
  c.scene.add(mesh);
}

// Align these short flights with the measured breaks in the west shore.
// Keep the walkable pavement above the wall open in line with Song'en.
function embankment(c: Campus, p: Paving) {
  const points = [
    [-59.94, 73.99],
    [-44.12, 80.52],
    [-30.87, 82.38],
    [-19.25, 82.01],
    [-13.24, 81.03],
    [2.83, 75.12],
    [7.88, 71.94],
  ] as const;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]!,
      [u, v] = points[i]!;
    const n = Math.ceil(Math.hypot(u - x, v - z) / 3.43);
    for (let j = 0; j < n; j++) {
      const dx = (u - x) / n,
        dz = (v - z) / n;
      const a = x + j * dx,
        b = z + j * dz;
      for (let k = 0; k < 4; k++) {
        const h = 0.11 + 0.098 * k;
        const t = b - k * 0.54 - 0.015;
        p.quad(
          [a, h, t],
          [a + dx, h, t + dz],
          [a + dx, h, t + dz - 0.532],
          [a, h, t - 0.532],
          k % 2 ? "#c3b6a5" : "#d6cebd",
        );
        p.quad(
          [a, h, t],
          [a, h - 0.164, t],
          [a + dx, h - 0.164, t + dz],
          [a + dx, h, t + dz],
          "#94897a",
        );
      }
      if (j % 2 === 0) {
        c.box(a, 0.254, b - 0.49, 0.266, 0.565, 0.88, "#d6d0bb");
        c.box(a, 0.55, b - 0.49, 0.339, 0.115, 0.99, "#ede4cf");
      }
      // Close the upper course against the path on the landward side.
      p.quad(
        [a, 0.404, b - 2.167],
        [a + dx, 0.404, b + dz - 2.167],
        [a + dx, 0.035, b + dz - 3.05],
        [a, 0.035, b - 3.05],
        "#bab3a6",
      );
      if (a < -28 || a > -16) {
        hedge(c, a, b - 3.1, dx, dz, 0.78);
        hedge(c, a, b - 3.84, dx, dz, 0.66, "#a6b748");
      }
    }
  }
  flag(c, -20.5, 77.18);
  for (const x of [-47, -39, -33, -27, -15, 11.6])
    shadeTree(c, x, 69 - Math.abs(x + 25) * 0.16, 1.06 + 0.15 * Math.cos(x));
}

function forecourt(c: Campus, p: Paving) {
  for (let k = 0; k < 44; k++) {
    const z = 122.12 + k * 1.331;
    const x = -96.027 + 0.1478 * (z - 122.106);
    for (let i = 0; i < 6; i++) {
      const u = x + (i - 3) * 0.762;
      p.quad(
        [u, 0.061, z],
        [u + 0.194, 0.061, z + 1.312],
        [u + 0.936, 0.061, z + 1.312],
        [u + 0.742, 0.061, z],
        (i + k) % 3 ? "#b7b5a8" : "#cac4b6",
      );
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [18.2, 28.5]) {
      c.add(post, s * x, 2.76, 51, 0.09, 5.52, 0.09, "#43504d");
      for (const side of [-1, 1]) {
        branch(c, s * x, 4.76, 51, 0.61 * side, 0.62, 0, 0.046, "#4b5049");
        c.add(round, s * x + 0.62 * side, 5.48, 51, 0.18, 0.18, 0.18, "#f8f0d9");
      }
      c.solid(s * x, 51, 0.19, 0.19, 5.52);
    }
    p.slab(s * 4.2, s * 4.44, 49.85, 69.25, 0.044, "#8e8679");
    p.slab(s * 5, s * 5.09, 49.85, 69.25, 0.044, "#ede1ca");
    for (let i = 0; i < 13; i++) {
      const x = s * (6.32 + 1.48 * i);
      p.slab(x - 0.704, x + 0.704, 49.8, 50.27, 0.044, "#aea291");
    }
    // The southern walk follows OSM 300460812 along the opposite shore.
    // Use the surveyed bends and leave the junctions at either end free.
    for (let k = 0; k < 8; k++) {
      const z = 125 + k * 7.17;
      const x = -96.027 + 0.1478 * (z - 122.106) + s * 3.96;
      palm(c, x, z, 11.24 + 0.82 * Math.sin(2.32 * k + s));
    }
    hedge(c, -95.26 + s * 5.12, 127, 6.93, 46.71, 0.66, "#a3ba42");
    hedge(c, 36 + s * 5.52, 126, 3.88, 32, 0.69, "#adbc44");
  }
}
export function songenTerrace(c: Campus) {
  c.place(-757, -337, 1.16);
  const p = new Paving();
  embankment(c, p);
  forecourt(c, p);
  p.finish(c);
  c.place();
}
