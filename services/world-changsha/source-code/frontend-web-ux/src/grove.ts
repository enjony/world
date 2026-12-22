import * as T from "three";
import { Batch, tone } from "./mesh";
import { Leaves, tree } from "./foliage";
import { islandLevel, sample, type Pose } from "./geography";
import { planted, trees } from "./planting";
// The distant crowns are small cutouts, grouped by location instead of one
// draw call per tree. Generate twigs only within walking distance.
export function groves(material: T.Material, leaf: T.Material, mobile: boolean) {
  const root = new T.Group();
  const bins = new Map<string, typeof trees>();
  for (const t of trees) {
    const key = [Math.floor(t.x / 67), Math.floor(t.z / 67)].join(":");
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key)!.push(t);
  }
  const cells = [...bins.values()].map((list) => {
    const x = list.reduce((s, t) => s + t.x, 0) / list.length,
      z = list.reduce((s, t) => s + t.z, 0) / list.length;
    return { list, x, z, level: 0, g: undefined as T.Group | undefined };
  });
  let far: T.Group | undefined;
  function backdrop(p: Pose) {
    if (far) {
      root.remove(far);
      far.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
    }
    far = new T.Group();
    const leaves = new Leaves(),
      batch = new Batch();
    for (const cell of cells) {
      if (cell.level || Math.hypot(p.x - cell.x, p.z - cell.z) > 1860) continue;
      for (const t of cell.list) {
        if (!planted(t)) continue;
        const { x, z, id, size } = t;
        const h = x < -198 && x > -950 ? islandLevel : 0;
        const tint = tone(0x4a7037, 0.74 + sample(id) * 0.69);
        // These crowns occupy just a few pixels. Share a single mesh
        // while retaining a leafy silhouette instead of a faceted sphere.
        batch.pole(x, h, z, 0.19 * size, 4.46 * size, 0x524b39, 3);
        for (let j = 0; j < 3; j++)
          leaves.spray([x, h + 2.38 * size, z], j * 2.095 + id, 0.5, 8 * size, 5.75 * size, tint);
      }
    }
    if (batch.count) far.add(batch.finish("远岸林带", material));
    leaves.addTo(far, leaf);
    for (const o of far.children) o.castShadow = o.receiveShadow = false;
    root.add(far);
  }
  let lastX = 1e5,
    lastZ = 1e5;
  function focus(p: Pose, force = false) {
    if (!force && Math.hypot(p.x - lastX, p.z - lastZ) < 10) return false;
    lastX = p.x;
    lastZ = p.z;
    let changed = false,
      shift = force || !far;
    for (const cell of cells) {
      const { x, z, list, g } = cell,
        delta = Math.hypot(p.x - x, p.z - z);
      const level = delta < (mobile ? 65 : 79) ? 3 : delta < 139 ? 2 : delta < 468 ? 1 : 0;
      if (cell.level === level && !force) continue;
      if (!cell.level || !level) shift = true;
      cell.level = level;
      if (g) {
        root.remove(g);
        g.traverse((o) => {
          if (o instanceof T.Mesh) o.geometry.dispose();
        });
        cell.g = undefined;
        changed = true;
      }
      if (!level) continue;
      const batch = new Batch(),
        leaves = new Leaves();
      const piece = new T.Group();
      for (const t of list) {
        if (!planted(t)) continue;
        const { x, z, id, size, willow } = t;
        const h = x < -198 && x > -950 ? islandLevel : 0;
        if (level === 1) {
          batch.pole(x, h, z, 0.181 * size, 4.48 * size, 0x51453a, 4);
          const color = tone(0x4d6d33, 0.61 + 0.75 * sample(id));
          for (let j = 0; j < 4; j++)
            leaves.spray(
              [x, h + 2.586 * size, z],
              j * 1.96 + id,
              0.49,
              7.35 * size,
              5.31 * size,
              color,
            );
        } else
          tree(
            batch,
            leaves,
            x,
            z,
            id,
            size,
            willow,
            level === 2 || (mobile && delta > 40),
            willow ? 0.36 : 0,
            h,
          );
      }
      if (batch.count) piece.add(batch.finish("香樟与柳", material));
      leaves.addTo(piece, leaf);
      if (piece.children.length) {
        cell.g = piece;
        root.add(piece);
        changed = true;
      }
    }
    if (shift) backdrop(p);
    return changed || shift;
  }
  return { root, focus };
}
