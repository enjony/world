import { deckCenter, yanwuRamp, lookout } from "./yanwu-ramps";
import { baichengRamp, openRampRail } from "./baicheng-ramps";
import * as T from "three";
import { Campus, disk, post, roof, round, ridge } from "./campus";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";
import { waterLevels } from "./heightmap";
import { studyLight } from "./light-study";
import { span, map, distanceToSegment, type Outline } from "./geography";
import { segments } from "./terrain";
import { inGateApproach } from "./gate-clearance";
import { GradedPaving } from "./graded-paving";
import { markedLane } from "./kindergarten-bank";

// Additional scenery outside the campus. These background elements are purely
// visual and do not alter the saved routes or collision layer.
export function panorama(c: Campus) {
  c.place();
  c.base = 0;
  sanctuary(c);
  c.base = 0;
  mountain(c);
  waterfront(c);
  skyline(c);
  c.base = undefined;
  c.place();
}
function tree(c: Campus, x: number, z: number, h: number, palm = false) {
  c.support(x, h * 0.5, z, h * 0.041, h, h * 0.041, "#635340", 0, post);
  if (palm) c.fronds(x, z, h / 6, h);
  else c.crown(x, z, h / 3.6, h);
}
const spruce = "#35725e",
  stone = "#dfd4bb";
function pavilion(c: Campus, y: number, r: number) {
  c.add(roof, 0, y + r * 0.18, 0, r, r * 0.36, r * 0.85, spruce);
  c.box(0, y, 0, 2 * r, 0.31, r * 1.7, "#a54f22");
  c.box(0, y + r * 0.37, 0, r * 0.64, 0.44, 0.57, "#efe5b5");
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      c.box(
        s * r * 0.91,
        y + r * 0.054,
        end * r * 0.84,
        r * 0.36,
        0.25,
        0.33,
        "#b98b4c",
        0,
        s * 0.34,
      );
      c.box(s * r * 1.06, y + r * 0.144, end * r * 0.84, r * 0.18, 0.19, 0.23, stone, 0, s * 0.81);
    }
    c.box(s * r * 0.37, y + r * 0.415, 0, r * 0.2, 0.28, 0.31, stone, 0, s * 0.47);
  }
}
function sanctuary(c: Campus) {
  // Keep the real pond footprint. Low granite parapets have a recessed rail.
  c.base = waterLevels[164548746];
  const shore = map.water.find(([id]) => id === 164548746)![1];
  segments([...shore, shore[0]!], (x, z, len, a) => {
    c.place(x, z, a);
    c.box(0, 0.14, 0, len, 0.4, 0.42, "#908979");
    for (const y of [0.55, 0.96]) c.box(0, y, 0, len, 0.095, 0.12, stone);
    for (let i = 0; i < len; i += 2.12) {
      c.box(i - len / 2, 0.68, 0, 0.19, 1.36, 0.19, stone);
      c.add(round, i - len / 2, 1.38, 0, 0.16, 0.17, 0.16, stone);
    }
  });
  const pagoda = new T.CylinderGeometry(0.48, 1, 1, 8);
  for (const s of [-1, 1]) {
    c.place(-853, -703, -0.37);
    const foot = c.project(s * 23, 13);
    c.place(foot.x, foot.z, -0.37);
    c.base = terrainHeight(foot.x, foot.z);
    c.support(0, 0.24, 0, 7, 0.48, 7, "#b0a693");
    for (let i = 1; i < 3; i++) c.box(0, 0.24 + i * 0.48, 0, 7 - i, 0.48, 7 - i, "#b0a693");
    for (let i = 0; i < 9; i++) {
      const y = 1.4 + 2.21 * i,
        r = 3.43 - 0.194 * i;
      c.add(post, 0, y + 1, 0, r * 0.55, 2.4, r * 0.55, "#cec1a5");
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        c.box(
          Math.sin(a) * r * 0.5,
          y + 0.85,
          Math.cos(a) * r * 0.5,
          0.49,
          0.77,
          0.16,
          "#544738",
          a,
        );
      }
      c.add(pagoda, 0, y + 1.93, 0, r, 1, r, stone);
      c.add(post, 0, y + 1.48, 0, r * 0.91, 0.14, r * 0.91, "#b99c6f");
    }
    c.add(post, 0, 23, 0, 0.12, 5, 0.12, "#937443");
    for (let i = 0; i < 7; i++)
      c.add(round, 0, 21.8 + i * 0.48, 0, 0.78 - 0.105 * i, 0.2, 0.78 - 0.105 * i, "#b4a579");
    c.place(-853, -703, -0.37);
    c.add(post, 15 * s, 9, 15, 0.11, 18, 0.11, "#cbb994");
    c.box(15 * s + 1.84, 16.48, 15, 3.7, 2.31, 0.09, "#ce2717");
  }
  for (const [id, h, p] of map.buildings) {
    if (id < 164548742 || id > 164548750) continue;
    const { x, z, w, d } = span(p);
    c.place(x, z, -0.37);
    c.base = terrainHeight(x, z);
    const r = Math.max(w, d) * 0.52;
    pavilion(c, h + 1, r);
    if (id === 164548747 || id === 164548750) {
      c.box(0, h + 5, 0, 1.08 * r, 8, 0.9 * r, "#97432c");
      pavilion(c, h + 9, r * 0.75);
    }
  }
  c.place();
  const paths = map.roads.filter(([, , , p]) => p.some(([x, z]) => x < -650 && z < -610));
  for (let i = 0; i < 275; i++) {
    const x = -950 + 300 * c.rnd(),
      z = -937 + 251 * c.rnd();
    if ((z > -737 && x > -900 && x < -802) || c.game.solid(x, z, 1.3)) continue;
    if (
      paths.some(([, w, , p]) =>
        p.some((a, j) => j > 0 && distanceToSegment(x, z, a, p[j - 1]!) < w * 0.5 + 1),
      )
    )
      continue;
    c.base = terrainHeight(x, z);
    tree(c, x, z, 5 + 8 * c.rnd());
  }
}
function mountain(c: Campus) {
  // Blend the canopy and exposed granite into the existing low-resolution DEM
  // beyond the north edge. Leave the campus side of the contour at ground level.
  const height = (x: number, z: number) => {
    const rise = Math.max(0, -z - 929);
    const profile = Math.max(0, 1 - ((x + 817) / 522) ** 2);
    const peak = 0.87 + 0.082 * Math.sin(x / 32 + z / 67) + 0.043 * Math.sin(x / 14 - z / 32);
    const distant = profile * Math.min(rise * 0.78, 227, Math.max(0, (610 - rise) * 0.93)) * peak;
    // The inner hillside now belongs to the same height field as the paths.
    return Math.max(terrainHeight(x, z), distant * T.MathUtils.smoothstep(rise, 185, 360));
  };
  const g = new T.PlaneGeometry(1044, 620, 86, 60).rotateX(-Math.PI / 2).translate(-817, 0, -1237);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)) - 1);
  // The canopy and steps use the actual height field within its extent.
  // Suppress the old coarse surface there so it cannot cover the new mesh.
  for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > -1240) pos.setY(i, -4);
  g.computeVertexNormals();
  c.scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: "#436139" })));
  for (let i = 0; i < 1900; i++) {
    const x = -1270 + c.rnd() * 900,
      z = -932 - c.rnd() * 449,
      y = height(x, z);
    if (Math.abs(x + 849) < 22 && z > -1020) continue;
    const rock = i % 22 === 0,
      r = 3.6 + c.rnd() * 8.4;
    const tint = ["#627d3f", "#375937", "#527235", "#6a853f", "#3f622e"][i % 5]!;
    c.add(round, x, y, z, r * 1.35, r * 0.97, r, rock ? "#97846d" : tint, i);
    if (!rock) {
      for (let j = 0; j < 3; j++)
        c.add(
          canopy,
          x,
          y + 0.68 * r,
          z,
          r * 3.1,
          r * 2.3,
          1,
          tint,
          i + j * 1.87,
          0.28,
          j === 0 ? 0.45 : 1.1,
        );
    }
  }
  for (let i = 0; i < 163; i++) {
    const x = -849,
      z = -929 - 0.38 * i,
      y = height(x, z);
    c.box(x, y + 0.08, z, 3.35, 0.47, 0.42, "#aca492");
    if (i % 5 === 0)
      for (const s of [-1, 1]) {
        c.add(post, x + s * 1.6, y + 0.6, z, 0.054, 1.19, 0.054, "#715a42");
        const dy = height(x, z - 1.9) - y;
        c.box(
          x + s * 1.6,
          y + 1.17 + dy * 0.5,
          z - 0.95,
          0.095,
          0.1,
          Math.hypot(1.9, dy) + 0.08,
          "#68503b",
          0,
          0,
          Math.atan2(dy, 1.9),
        );
      }
    if (i % 6 === 0) {
      const side = i % 12 ? 1 : -1;
      c.base = y;
      tree(c, x + side * 3.8, z, 5 + c.rnd() * 3.6);
      c.add(ridge, x - side * 4, y * 0.002, z, 2.55, 1 + c.rnd() * 2, 2.8, "#907f6c", i);
      c.base = 0;
    }
  }
}
function waterfront(c: Campus) {
  // Glow uses the same time-of-day uniform as the sky. Batch all bridge strips.
  const lights: T.Matrix4[] = [];
  function strip(x: number, y: number, z: number, w: number, h: number, d: number) {
    const p = c.project(x, z);
    lights.push(
      new T.Matrix4()
        .makeRotationY(c.axis)
        .scale(new T.Vector3(w, h, d))
        .setPosition(p.x, y, p.z),
    );
  }
  const cap = new T.CylinderGeometry(1, 0.34, 1, 12);
  const ramps = !c.scene.userData.recordLot && typeof HTMLCanvasElement !== "undefined";
  for (const [id, w, raised, p] of map.roads) {
    if (ramps && (baichengRamp(id) || yanwuRamp(id))) continue;
    if (
      !raised ||
      lookout(id) ||
      id === 152446094 ||
      id === 152446096 ||
      p[0]![0] > -350 ||
      p[0]![1] < -300
    )
      continue;
    const y = deckCenter(id);
    segments(p, (x, z, len, a) => {
      c.place(x, z, a);
      for (const s of [-1, 1]) {
        if (ramps && openRampRail(id, s, x)) continue;
        const edge = s * (w * 0.5 + 0.2);
        strip(0, y + 0.49, edge, len + 0.85, 0.28, 0.15);
        c.box(0, y + 1.59, edge, len + 0.76, 0.105, 0.115, "#eaeee9");
        for (let i = 0; i < len; i += 4.35)
          c.box(i - len / 2, y + 1.19, edge, 0.105, 0.86, 0.115, "#e3ebe8");
      }
      for (let i = 0; i < len; i += 35) {
        const u = i - len / 2;
        c.add(cap, u, y - 1.78, 0, w * 0.36, 2.23, w * 0.36, "#c9cbbf");
        c.add(post, u, 0.4, 0, 1.33, 1.42, 1.33, "#68675e");
        strip(u, y - 2.9, 0, 2.23, 0.34, 2.23);
        if (w < 5 || (ramps && openRampRail(id, 1, x))) continue;
        c.add(post, u, y + 3.24, w * 0.47, 0.079, 5.42, 0.079, "#cbd3d2");
        strip(u, y + 5.98, w * 0.47 - 0.55, 0.46, 0.21, 1.51);
      }
    });
  }
  // Observation promenade along the water side of the sand.
  const deck: Outline = [
    [-517, 268],
    [-484, 255],
    [-437, 243],
    [-377, 244],
    [-322, 253],
    [-256, 273],
    [-205, 288],
    [-138, 317],
    [-87, 347],
    [-62, 363],
  ];
  segments(deck, (x, z, len, a) => {
    c.place(x, z, a);
    c.box(0, 0.73, 0, len + 0.83, 0.55, 4.44, "#849ab8");
    for (const s of [-1, 1]) {
      for (const y of [1.19, 1.82, 2.07])
        c.box(0, y, 2.15 * s, len + 0.74, 0.082, 0.105, "#e0e7df");
      for (let j = 0; j < len; j += 0.49) {
        const u = j - len / 2;
        c.box(u, 1.5, 2.15 * s, 0.052, 1.06, 0.052, "#d1dad8");
        if (s === 1) c.box(u, 1.005, 0, 0.021, 0.012, 4.43, "#635345");
      }
      for (let j = 0; j < len; j += 5.8) {
        c.add(post, j - len / 2, 0.18, 1.45 * s, 0.29, 0.74, 0.29, "#bcb8aa");
        c.box(j - len / 2, 1.6, 2.15 * s, 0.118, 1.27, 0.118, "#f0f2e5");
      }
    }
    for (let j = 4; j < len; j += 26) {
      c.add(post, j - len / 2, 3.08, -2, 0.095, 4.21, 0.095, "#55575a");
      c.add(round, j - len / 2, 5.27, -2, 0.26, 0.33, 0.26, "#fff1cb");
    }
  });
  const material = new T.MeshLambertMaterial({ color: "#d9ede7" });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightWeight = studyLight.nightWeight;
    shader.fragmentShader =
      "uniform float nightWeight;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += nightWeight * vec3(2.15,4.6,4.3);",
      );
  };
  const lightsMesh = new T.InstancedMesh(new T.BoxGeometry(), material, lights.length);
  lights.forEach((m, i) => lightsMesh.setMatrixAt(i, m));
  c.scene.add(lightsMesh);
  const paint = new GradedPaving(c);
  for (const [id, w, , p] of map.roads) {
    if (id !== 1329802045 && id !== 1329802046) continue;
    segments(p, (x, z, len, a) => {
      if (x > 144 || x < -264) return;
      c.place(x, z, a);
      for (let i = 4; i < len; i += 11) {
        const u = i - len / 2,
          v = w * 0.5 + 1.8;
        const at = c.project(u, v);
        if (at.x < -230) continue;
        const h = 6 + c.rnd() * 3;
        // The exposed retaining wall directly borders the north lanes.
        // Preserve the flanking trees and the palms across the boulevard.
        if (id === 1329802045 && ((at.x > -197 && at.x < -114) || Math.abs(at.x - 44) < 13))
          continue;
        // Put the root and crown on the actual verge, above sea level.
        // Leave the boarding apron and the exit of the bus yard open.
        c.base = terrainHeight(at.x, at.z);
        const yard = id === 1329802046 && at.x > 16 && at.x < 136;
        if (yard) {
          // Preserve the random stream used by the next palms.
          for (let k = 0; k < 12; k++) c.rnd();
          c.base = 0;
          continue;
        }
        if (!inGateApproach(at, 2)) tree(c, u, v, h, id === 1329802046);
        if (id === 1329802045)
          for (let j = 0; j < 4; j++) {
            const x = u + j * 2,
              z = v + 0.2;
            if (!inGateApproach(c.project(x, z), 2.5))
              c.add(canopy, x, 1, z, 5, 2.5, 1, "#6d893e", j);
          }
        c.base = 0;
      }
      if (markedLane(id, x)) {
        // The divided road below the kindergarten has three lanes each way.
        for (const side of [-1, 1])
          for (let i = 2.5; i < len - 1.5; i += 8)
            paint.box(i - len / 2, -0.01, (side * w) / 6, 3, 0.013, 0.15, "#f3eee2");
        return;
      }
      for (let j = -1; j <= 1; j++)
        for (let i = 0; i < len - 3; i += 7)
          c.box(i - len / 2, 0.018, j * 3, 2.75, 0.013, 0.125, "#f3eee2");
    });
  }
  paint.finish();
  c.place();
}
function skyline(c: Campus) {
  // Distant city blocks beyond the western edge of the playable area.
  for (let i = 0; i < 230; i++) {
    const x = -1860 - c.rnd() * 1007,
      z = -343 + (x + 1860) * 0.68 - c.rnd() * 490,
      h = 12 + c.rnd() ** 3 * 109;
    c.support(x, h * 0.46, z, 36, h * 1.08, 34, i % 3 ? "#bbbbaf" : "#829397");
    for (let k = 8; k < h; k += 6) c.box(x, k, z, 36.7, 2.6, 34.7, "#466678");
  }
  for (const [id, h, p] of map.buildings) {
    if (id !== 564921671 && id !== 564921672) continue;
    const { x, z } = span(p);
    c.place(x, z, 1.17);
    c.base = terrainHeight(x, z);
    c.support(0, 6.8, 0, 52, 13.6, 39, "#a4a8a4", 0, disk);
    for (let j = 0; j < 4; j++) c.add(disk, 0, 3 + j * 3.58, 0, 52.35, 1.48, 39.4, "#4a6f89");
    // Tapering steel ribs follow each elliptical floor of the curtain wall.
    for (let i = 0; i < 66; i++) {
      const f = i / 66,
        r = 37 * Math.sqrt(1 - f ** 4);
      for (let j = 0; j < 30; j++) {
        const a = (j * Math.PI) / 15;
        c.box(
          37 - r + (r + 0.25) * Math.cos(a),
          (h * (i + 0.5)) / 66,
          28.25 * Math.sin(a),
          0.31,
          h / 66 + 0.04,
          0.35,
          j % 5 ? "#6391aa" : "#dfedf4",
        );
      }
      if (i > 58) c.add(disk, 37 - r, (h * (i + 0.5)) / 66, 0, r + 0.3, 0.78, 28.4, "#eeeadd");
    }
    c.place();
  }
}
