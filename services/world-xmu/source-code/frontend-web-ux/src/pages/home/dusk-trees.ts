import { distantShapes } from "./detail-shapes";
import * as T from "three";
import { type Campus, post, round } from "./campus";
import { canopy, leaf, fineLeaf } from "./plants";
import { branch } from "./postcard-garden";
import { terrainHeight } from "./relief";

// A spray of jointed, drooping twigs. Each ribbon bends at the shoulder
// and tapers toward the water. Reuse this mesh throughout the windbreak.
function spray(high: boolean) {
  const positions: number[] = [],
    indices: number[] = [];
  const n = high ? 26 : 13;
  const steps = high ? 4 : 3;
  for (let j = 0; j < n; j++) {
    const a = j * 2.4,
      r = 0.27 + (0.52 * ((j * 17) % n)) / n,
      len = 0.81 + 0.44 * Math.cos(a * 1.43);
    const u = Math.sin(a),
      v = Math.cos(a);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = (0.995 - 0.971 * t) * (high ? 0.046 : 0.083);
      const x = u * r * (0.51 + t * 0.61) + t * t * 0.29 + 0.05 * Math.sin(a * 4 + i * 1.15),
        z = v * r * (0.38 + t * 0.66) + 0.06 * Math.sin(a + i * 1.91);
      const y = 0.28 - 0.43 * r - (0.33 * t + 0.83 * t * t) * len;
      const k = positions.length / 3;
      positions.push(x - v * w, y, z + u * w, x + v * w, y, z - u * w);
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1, k, k - 1, k - 2, k + 1, k - 1, k);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function windbreak(c: Campus, needles: T.BufferGeometry, x: number, z: number, s: number) {
  if (c.game.solid(x, z, 1)) return;
  c.place(x, z, -0.27);
  c.base = terrainHeight(x, z);
  c.solid(0, 0, 0.56, 0.58, 7.8 * s);
  const bark = "#483e34";
  const limb = (u: number, y: number, v: number, du: number, dy: number, dv: number, r: number) =>
    branch(c, u * s, y * s, v * s, du * s, dy * s, dv * s, r * s, bark);
  limb(0, -0.21, 0, 0.05, 1.56, 0.26, 0.32);
  c.add(round, 0.05 * s, 1.32 * s, 0.26 * s, 0.37 * s, 0.43 * s, 0.39 * s, bark);
  for (let i = 0; i < 6; i++)
    limb(0, 0.32, 0, 0.83 * Math.sin(i * 2.4), -0.58, 0.97 * Math.cos(i * 2.4), 0.115);
  for (let j = 0; j < 4; j++) {
    const a = j * 1.65 + x;
    const dx = 2.13 * Math.sin(a),
      dz = 2.15 * Math.cos(a) + 1.65;
    const h = 3.3 + 0.54 * Math.sin(a);
    limb(0.05, 1.31, 0.26, dx * 0.38, h, dz * 0.61, 0.184);
    const u = 0.05 + dx * 0.38,
      v = 0.26 + dz * 0.61;
    limb(u, h + 1.3, v, dx * 0.66, 2.6, dz * 0.43, 0.132);
    for (let i = 0; i < 4; i++) {
      const angle = a + i * 2.41;
      const px = u + dx * 0.66,
        pz = v + dz * 0.43;
      const du = 1.89 * Math.sin(angle),
        dv = 1.82 * Math.cos(angle) + 0.44;
      const dy = 0.97 + 0.71 * Math.sin(i * 1.73 + j * 4.06);
      limb(px, h + 3.9, pz, du, dy, dv, 0.064);
      const tx = (px + du) * s,
        ty = (h + 3.9 + dy) * s,
        tz = (pz + dv) * s;
      for (let k = 0; k < 2; k++)
        c.add(
          canopy,
          tx,
          ty,
          tz,
          3.84 * s,
          2.52 * s,
          1,
          k ? "#445544" : "#364a3c",
          angle + k * 1.63,
          0,
          0.24,
        );
      for (let k = 0; k < (c.high ? 5 : 3); k++) {
        const b = angle + 2.4 * k;
        const l = 0.69 + 0.49 * Math.cos(b * 3);
        c.add(
          needles,
          tx + 1.06 * s * Math.cos(b),
          ty - 0.24 * s,
          tz + 1.17 * s * Math.sin(b),
          s,
          l * s,
          s,
          k % 2 ? "#526846" : "#3b5846",
          b,
        );
      }
    }
  }
  c.place();
  c.base = undefined;
}

function fanPalm(c: Campus, x: number, z: number, h: number) {
  if (c.game.solid(x, z, 1.1)) return;
  c.base = terrainHeight(x, z);
  c.solid(x, z, 0.59, 0.59, h);
  c.add(post, x, h * 0.47, z, 0.298, h * 1.07, 0.298, "#645440");
  for (let i = 0; i < (c.high ? 15 : 7); i++) {
    c.add(post, x, h * (0.12 + (0.79 * i) / (c.high ? 15 : 7)), z, 0.313, 0.075, 0.313, "#8c7761");
  }
  c.add(round, x, h - 0.32, z, 0.56, 0.82, 0.56, "#625136");
  for (let j = 0; j < (c.high ? 21 : 13); j++) {
    const a = j * 2.39996 + h,
      tilt = 0.91 - 0.34 * (j % 6);
    c.add(
      c.high ? fineLeaf : leaf,
      x,
      h,
      z,
      0.86,
      0.96,
      0.71 + 0.17 * Math.sin(a * 1.86),
      ["#657747", "#607338", "#405637", "#7e8844", "#36492d"][j % 5]!,
      a,
      0,
      tilt,
    );
  }
  c.base = undefined;
}

export function beachTrees(c: Campus) {
  const needles = spray(c.high);
  if (c.high) distantShapes.set(needles, spray(false));
  for (const [x, z, s] of [
    [-261.4, 238.5, 1.07],
    [-275.8, 236.2, 0.93],
    [-287.4, 234.5, 1.12],
    [-303.6, 234.2, 1.04],
    [-234.1, 244.7, 1.09],
    [-219.3, 254.3, 0.96],
    [-176.6, 272.8, 1.05],
  ] as const)
    windbreak(c, needles, x, z, s);
  // Low palms grow beyond the taller roadside row. Leave the boardwalk
  // and the central path to the sand free of trunks.
  for (const [x, z] of [
    [-326, 245],
    [-310, 244],
    [-303, 247],
    [-292, 252],
    [-285, 251],
    [-279, 253],
    [-265, 258],
    [-242, 267],
    [-235, 271],
    [-222, 275],
    [-207, 278],
    [-198, 282],
    [-182, 291],
    [-163, 295],
    [-152, 299],
    [-142, 304],
    [-126, 311],
    [-119, 313],
    [-112, 317],
    [-98, 321],
    [-89, 329],
    [-80, 332],
    [-73, 340],
  ] as const)
    fanPalm(c, x, z, 4.68 + 1.09 * Math.cos(x * 1.53));
}
