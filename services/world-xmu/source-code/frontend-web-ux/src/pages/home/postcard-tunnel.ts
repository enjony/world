import * as T from "three";
import { type Campus, post, round } from "./campus";
import { canopy } from "./plants";
import { hedge } from "./postcard-garden";
import { tunnelFloor, tunnelYaw, tunnelZ } from "./relief";

// A folded, lobed ivy leaf. All tendrils share the same small mesh.
const ivyLeaf = new T.BufferGeometry();
ivyLeaf.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    [
      0, 0.04, 0.21, 0, 0.69, 0, -0.61, 0.47, 0.05, -0.44, 0.19, 0, -0.83, -0.26, 0.05, -0.32,
      -0.31, 0, 0, -1, 0, 0.32, -0.31, 0, 0.83, -0.26, 0.05, 0.44, 0.19, 0, 0.61, 0.47, 0.05,
    ],
    3,
  ),
);
ivyLeaf.setIndex(Array.from({ length: 10 }, (_, k) => [0, k + 1, 1 + ((k + 1) % 10)]).flat());
ivyLeaf.computeVertexNormals();

function ivy(c: Campus) {
  const colors = ["#607435", "#668339", "#77913e", "#95a944", "#465e31"];
  // Allow a clear rectangle around the inscription. The upper wall and
  // both returns carry a thicker layer of leaves than the stone voussoirs.
  for (let j = 0; j <= 31; j++) {
    const x = -6.52 + j * 0.42;
    const hem = Math.abs(x) < 2.7 ? 6.64 : Math.max(2.73, 8.32 - Math.abs(x));
    for (let k = 0; k < 12; k++) {
      const y = 9.31 - 0.584 * k;
      if (y < hem - 0.54 * c.rnd()) break;
      if (k > 1 && c.rnd() < 0.24) continue;
      c.add(
        canopy,
        x + 0.33 * (c.rnd() - 0.5),
        y,
        1.085 + 0.058 * c.rnd(),
        0.66 + 0.52 * c.rnd(),
        0.65 + 0.41 * c.rnd(),
        1,
        colors[(j + k * 3) % colors.length]!,
        (c.rnd() - 0.5) * 0.53,
        c.rnd() * Math.PI,
        0.18 * (c.rnd() - 0.5),
      );
    }
  }
  // Fine stems run down the face in loose, overlapping loops.
  for (let j = 0; j < (c.high ? 32 : 19); j++) {
    const x0 = (c.rnd() - 0.5) * 12.77;
    const bottom = Math.abs(x0) < 3 ? 6.18 : Math.max(2.48, 7.74 - Math.abs(x0));
    let x = x0,
      y = 9.436;
    const n = 4 + Math.floor((9.4 - bottom) * 1.94);
    for (let i = 1; i <= n; i++) {
      const u = x0 + 0.29 * Math.sin(i * 1.38 + j),
        v = 9.43 - ((9.43 - bottom) * i) / n;
      const z = 1.184 + 0.046 * Math.sin(j * 1.6);
      c.add(
        post,
        (x + u) / 2,
        (y + v) / 2,
        z,
        0.014,
        Math.hypot(u - x, v - y) + 0.014,
        0.014,
        "#584931",
        0,
        Math.atan2(x - u, v - y),
      );
      for (let k = 0; k < (c.high ? 4 : 1); k++) {
        const t = c.rnd(),
          r = 0.064 + 0.078 * c.rnd();
        c.add(
          ivyLeaf,
          x + t * (u - x),
          y + t * (v - y),
          z + 0.043 * c.rnd(),
          r,
          r,
          r,
          colors[(j + k) % 5]!,
          0.68 * (c.rnd() - 0.5),
          1.72 * (c.rnd() - 0.5),
        );
      }
      x = u;
      y = v;
    }
  }
  // Keep foliage clear of the four gold letters and the usable opening.
  for (let j = -34; j <= 34; j++) {
    const a = j * 0.034,
      x = 4.43 * Math.sin(a),
      y = 1.24 + 3.645 * Math.cos(a);
    const r = 0.28 + 0.33 * c.rnd();
    c.add(canopy, x, y, 1.211, r * 1.54, r, 1, colors[Math.abs(j) % 5]!, 0, -a, 0.183);
    const n = c.high ? 7 : 3;
    for (let k = 0; k < n; k++) {
      const s = 0.061 + 0.053 * c.rnd();
      c.add(
        ivyLeaf,
        x + (c.rnd() - 0.5) * 0.31,
        y + (c.rnd() - 0.5) * 0.25,
        1.22 + 0.055 * c.rnd(),
        s,
        s,
        s,
        colors[(34 + j + k) % 5]!,
        c.rnd() - 0.5,
        (c.rnd() - 0.5) * 2.06,
      );
    }
  }
}

function crossing(c: Campus) {
  // Amber studs on the six rumble strips at the mouth.
  for (let i = 0; i < 6; i++)
    for (let j = -13; j <= 13; j++) {
      c.box(
        0.279 * j,
        0.048,
        1.39 + i * 0.54,
        0.152,
        0.032,
        0.211,
        (i + j) % 2 ? "#edb345" : "#e49328",
      );
    }
  // Blue pedestrian lane board on the lamp standard beside the portal.
  const x = 4.93,
    z = 2.998;
  c.box(x, 2.51, z, 0.694, 1.03, 0.073, "#215699");
  c.box(x, 2.55, z + 0.041, 0.49, 0.018, 0.018, "#eee7d1");
  for (const s of [-1, 1]) {
    const u = x + s * 0.132;
    c.box(u, 2.298, z + 0.045, 0.02, 0.3, 0.016, "#eee7d1");
    for (const d of [-1, 1])
      c.box(
        u + d * 0.033,
        2.3 + 0.105 * s,
        z + 0.045,
        0.023,
        0.11,
        0.019,
        "#eee7d1",
        0,
        s * d * 0.66,
      );
    c.box(u, 2.795, z + 0.049, 0.036, 0.348, 0.022, "#eee7d1", 0, s * 0.69);
  }
  c.box(x, 2.661, z + 0.05, 0.506, 0.03, 0.019, "#eee7d1");
  c.add(round, x, 2.84, z + 0.051, 0.039, 0.04, 0.024, "#f4ebd7");
  c.box(x, 2.747, z + 0.051, 0.066, 0.124, 0.022, "#f4ebd7", 0, -0.37);
  c.solid(x, 2.9, 0.155, 0.155, 6.66);
  for (const s of [-1, 1]) {
    hedge(c, s * 5.36, 1.66, s * 3.74, 0.22, 0.96, "#648436");
    for (let i = 0; i < 13; i++) {
      const r = 0.16 + 0.31 * c.rnd();
      c.add(
        round,
        s * (4.54 + i * 0.23),
        0.061,
        1.83 + 0.41 * c.rnd(),
        r * 1.11,
        r,
        r * 0.99,
        i % 2 ? "#8a7760" : "#aba184",
        c.rnd() * 4,
      );
    }
  }
}

export function tunnelGarden(c: Campus) {
  const base = c.base;
  // Plant against the portal, beneath the hillside sampled above the bore.
  c.base = tunnelFloor;
  c.place(-198.4, tunnelZ(-198.4), tunnelYaw - Math.PI / 2);
  ivy(c);
  crossing(c);
  // West face of the existing building above the portal, between floors.
  c.place(-189.15, -121.95, 0.195 - Math.PI / 2);
  c.sign("后 勤 服 务 综 合 楼", 2.37, 10.153, 7.512, 6.81, 0.934, "transparent", "#ac8347");
  c.place();
  c.base = base;
}
