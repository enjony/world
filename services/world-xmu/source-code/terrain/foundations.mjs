// Workstation-only. All height queries use the full terrain, even for the
// buildings transferred with the small entrance mesh on a cold start.
import { placeInstances } from "../frontend-web-ux/src/pages/home/place-instances";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { edgeLow, supportLevel } from "../frontend-web-ux/src/pages/home/foundation";
import { map } from "../frontend-web-ux/src/pages/home/geography";
import { terrainHeight } from "../frontend-web-ux/src/pages/home/relief";

const outlines = new Map(map.buildings.map(([id, , ring]) => ["OSM " + id, ring]));
function outlineLow(ring) {
  let a = ring.at(-1),
    low = Infinity;
  for (const b of ring) {
    low = Math.min(low, edgeLow(...a, ...b));
    a = b;
  }
  return low;
}

function isSupport(name, datum, kind, bottom, w, h, d) {
  // The west tunnel building has its own offset abutment. Keep the
  // bore, the water pavilion, arcades and bridges clear underneath.
  if (name.includes("隧道") || name === "情人谷亭廊" || name.startsWith("外围墙")) return false;
  if (h < 0.045 || Math.min(w, d) < 0.073) return false;
  if (bottom > datum + 0.16) {
    // Full-height dormitory end fins, recessed lab returns and the thin
    // stone course around the foot of the coastal housing blocks.
    if (kind === "wall" && name.startsWith("海韵学生住宿") && h > 15 && w < 0.7 && d > 10)
      return true;
    if (kind === "wall" && name.startsWith("海韵教学实验楼") && h > 12 && bottom <= datum + 0.51)
      return true;
    if (kind !== "block") return false;
    // The full-height party walls between projecting balconies extend
    // beyond the main footing on the downhill side of Haibin Road.
    if (
      name.startsWith("海滨周边住宅") &&
      bottom <= datum + 0.55 &&
      h > 8 &&
      w <= 0.23 &&
      Math.abs(d - 1.18) < 0.01
    )
      return true;
    if (
      name.startsWith("厦门软件园一期") &&
      bottom <= datum + 0.31 &&
      Math.min(w, d) > 8 &&
      h > 0.4
    )
      return true;
    if (name.startsWith("艺术学院") && bottom <= datum + 0.19 && w > 20 && d > 3) return true;
    if (
      ["OSM 154987221", "OSM 154987227", "OSM 156166982", "OSM 154987217"].includes(name) &&
      bottom <= datum + 0.32 &&
      h < 0.25 &&
      w > 3 &&
      d > 2
    )
      return true;
    return bottom <= datum + 0.24 && h < 0.18 && Math.min(w, d) > 5 && w * d > 65;
  }
  if (kind === "wall" || kind === "post") return true;
  if (kind === "disk") return h > 1.5 || Math.min(w, d) > 3;
  // The arts centre drum, pagoda, twin towers and Law courtyard use
  // custom profiles. Never rescale an arch, canopy or window reveal.
  if (kind.startsWith("profile-"))
    return (
      [
        "OSM 154987231",
        "OSM 1520559236",
        "OSM 564921671",
        "OSM 564921672",
        "法学院 · 1486350759",
      ].includes(name) &&
      h >= 1 &&
      Math.min(w, d) > 4
    );
  return h >= 0.28 || (w * d >= 1.35 && Math.min(w, d) > 0.22);
}

export async function foundations(file, groups, shifts, placements, origins) {
  const bytes = await Bun.file(file).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  const bases = {};
  let group = 0,
    count = 0,
    checked = 0;
  const lots = new Set(),
    shells = new Set();
  scene.traverse((node) => {
    if (!node.isInstancedMesh) return;
    const g = group++;
    const { kind, finish } = node.userData;
    const outline = outlines.get(kind);
    if (
      !outline &&
      !kind.startsWith("profile-") &&
      !["wall", "block", "post", "disk"].includes(kind)
    )
      return;
    if (finish === "vehicle" || finish === "bus-glass") return;
    const m = node.instanceMatrix.array;
    placeInstances(m, node.count, placements[g]);
    const geo = node.geometry;
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    const w = max.x - min.x,
      d = max.z - min.z;
    const runs = shifts[g];
    let read = 0,
      write = 0;
    for (let k = 0; k < runs.length; k += 2) {
      const end = read + runs[k],
        mm = runs[k + 1];
      if (mm === null) {
        read = end;
        continue;
      }
      for (; read < end; read++, write++) {
        const [name] = groups[g][read];
        const j = read * 16;
        if (
          m[j + 5] <= 0 ||
          Math.abs(m[j + 1]) + Math.abs(m[j + 9]) + Math.abs(m[j + 4]) + Math.abs(m[j + 6]) > 0.0001
        )
          continue;
        const x = m[j + 12],
          z = m[j + 14];
        const y = Math.fround(m[j + 13] + mm / 1000);
        const bottom = y + m[j + 5] * min.y,
          h = m[j + 5] * (max.y - min.y);
        const wx = m[j] * w * 0.5,
          wz = m[j + 2] * w * 0.5,
          dx = m[j + 8] * d * 0.5,
          dz = m[j + 10] * d * 0.5;
        const datum = origins.has(name) ? origins.get(name) + mm / 1000 : terrainHeight(x, z);
        if (
          !outline &&
          !isSupport(name, datum, kind, bottom, Math.hypot(wx, wz) * 2, h, Math.hypot(dx, dz) * 2)
        )
          continue;
        const cx = x + 0.5 * (m[j] * (min.x + max.x) + m[j + 8] * (min.z + max.z));
        const cz = z + 0.5 * (m[j + 2] * (min.x + max.x) + m[j + 10] * (min.z + max.z));
        const low = outline ? outlineLow(outline) : supportLevel(cx, cz, wx, wz, dx, dz);
        if (!Number.isFinite(low)) throw Error("Missing terrain for " + name);
        if (outline) shells.add(kind);
        checked++;
        if (bottom <= low - 0.07) continue;
        // Runs are indexed AFTER removing replaced geometry. Round down
        // into the slope, under the grass surface, in whole decimetres.
        const amount = Math.ceil((bottom - low + 0.16) * 10);
        const entries = (bases[g] ??= []);
        if (entries.at(-3) + entries.at(-2) === write && entries.at(-1) === amount)
          entries[entries.length - 2]++;
        else entries.push(write, 1, amount);
        lots.add(name);
        count++;
      }
    }
    if (read !== node.count) throw Error("Base schedule differs from GLB at " + g);
  });
  if (group !== groups.length) throw Error("Foundation groups missing");
  console.log(
    "Ground supports",
    checked,
    "shells",
    shells.size,
    "extensions",
    count,
    "lots",
    lots.size,
  );
  return bases;
}
