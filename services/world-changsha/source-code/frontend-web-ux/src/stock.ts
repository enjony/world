import * as T from "three";
import { resources, type Source } from "@libraries/city-runtime/resources";
import type { Block } from "./district-data";
import type { Pose } from "./geography";
import { Batch } from "./mesh";
import { batchBlock } from "./blocks";

export const templates = new Map([
  [1557985209, "building_d"],
  [1554824432, "building_k"],
  [1558235183, "building_skyscraper_a"],
  [1558235184, "building_skyscraper_c"],
] as const);
type Id = 1557985209 | 1554824432 | 1558235183 | 1558235184;
type Model = NonNullable<ReturnType<typeof templates.get>>;
type Collection = Pick<typeof import("./collection"), "asset">;

// Align the original local X and Z bounds with a real quadrilateral,
// preserving the height of the existing game shell at the same site.
export function mount(model: T.Group, [id, h, , p]: Block) {
  const x = (p[0]! + p[4]!) / 2,
    z = (p[1]! + p[5]!) / 2;
  const side = (j: number) => Math.hypot(p[j + 2]! - p[j]!, p[j + 3]! - p[j + 1]!);
  const k = id === 1554824432 ? 2 : 0,
    w = side(k),
    d = side(2 - k);
  const a = Math.atan2(p[k + 3]! - p[k + 1]!, p[k + 2]! - p[k]!);
  const result = new T.Group();
  const object = model.clone();
  const bounds = new T.Box3().setFromObject(object);
  const pivot = bounds.getCenter(new T.Vector3()),
    size = bounds.getSize(new T.Vector3());
  object.position.set(-pivot.x, -bounds.min.y, -pivot.z);
  object.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = o.receiveShadow = true;
      if (o.material instanceof T.MeshStandardMaterial) {
        const lit = new T.MeshLambertMaterial({ map: o.material.map, color: 0xd0c3b1 });
        o.material = lit;
      }
    }
  });
  result.position.set(x, 0.003, z);
  result.scale.set(w / size.x, h / size.y, d / size.z);
  result.rotation.y = -a;
  result.add(object);
  result.name = "Kenney · " + id;
  return result;
}
type Site = {
  row: Block;
  name: Model;
  x: number;
  z: number;
  placeholder: T.Mesh;
  priority: "high" | "low" | "paused";
  pending: boolean;
  complete: boolean;
  retry: number;
};
// Loading the detailed replacement never changes physics, and the survey
// fallback stays in place on a broken or offline connection.
export function stock(
  material: T.Material,
  changed: (count: number) => void,
  load: () => Promise<Collection> = () => import("./collection"),
  queue = resources,
) {
  const root = new T.Group(),
    sites: Site[] = [];
  let count = 0;
  function add(row: Block) {
    const name = templates.get(row[0] as Id);
    if (!name) return false;
    const b = new Batch();
    const p = row[3];
    b.surface = row[1] > 35 ? 11 : 10;
    batchBlock(b, row, 0xb4b4ac, 0x9c948b);
    const placeholder = b.finish("测绘轮廓 " + row[0], material);
    root.add(placeholder);
    sites.push({
      row,
      name,
      x: (p[0]! + p[4]!) / 2,
      z: (p[1]! + p[5]!) / 2,
      placeholder,
      priority: "paused",
      pending: false,
      complete: false,
      retry: 0,
    });
    return true;
  }
  function inRange(site: Site, p: Pose) {
    const gap = Math.hypot(p.x - site.x, p.z - site.z);
    const tall = site.row[1] > 35;
    return gap < (tall ? 234 : 86) ? "here" : gap <= (tall ? 495 : 184) ? "nearby" : "away";
  }
  function nearbyModels(
    p: Pose,
    files: Record<Model, Source>,
    surveys: Source[],
    available: boolean,
  ) {
    const groups: Record<Site["priority"], Source[]> = { high: [], low: [], paused: [] };
    for (const site of sites) {
      if (site.complete) continue;
      const range = inRange(site, p);
      const priority =
        range === "here" && available ? "high" : range === "nearby" ? "low" : "paused";
      if (priority === "high" && site.priority !== "high") site.retry = 0;
      site.priority = priority;
      groups[priority].push(files[site.name]);
    }
    // Promote the whole model before narrowing the speculative list. Revoke
    // old foreground work only once the queue can no longer start its neighbours.
    queue.prioritize(groups.high, "high");
    queue.prefetchOnly([...surveys, ...groups.low]);
    queue.prioritize(groups.paused, "paused");
    queue.prioritize(groups.low, "low");
  }
  function focus(prefetch: boolean, retryAt?: (time: number) => void) {
    for (const site of sites) {
      if (
        site.complete ||
        site.pending ||
        performance.now() < site.retry ||
        site.priority === "paused" ||
        (site.priority === "low" && !prefetch)
      )
        continue;
      site.pending = true;
      let speculative = site.priority === "low";
      load()
        .then(async (m) => {
          // Travel or walking may have changed demand during the decoder import.
          if (site.priority === "paused") return;
          speculative = site.priority === "low";
          const model = await m.asset(site.name, speculative);
          const building = mount(model, site.row);
          root.add(building);
          root.remove(site.placeholder);
          site.placeholder.geometry.dispose();
          site.complete = true;
          changed(++count);
        })
        .catch(() => {
          site.retry = speculative && site.priority === "high" ? 0 : performance.now() + 4e3;
          retryAt?.(site.retry);
        })
        .finally(() => (site.pending = false));
    }
  }
  return { root, add, focus, nearbyModels };
}
