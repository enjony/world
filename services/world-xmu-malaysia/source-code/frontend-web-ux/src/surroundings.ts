import * as T from "three";
import type { Kit } from "./kit";
import { downloads } from "./downloads";
import { bounds, openPlan, boundaries, type Landmark } from "./sepang-plan";
import { editions, loadSite, studies } from "./sepang-models";
import { neighbourhoods, signboards } from "./sepang-buildings";
import { infrastructure, landscapePlan, vergesAlong } from "./sepang-verges";
import { regionalSurface } from "./sepang-surface";
import { lowlands } from "./sepang";
import { findPlace } from "./places";
import { projection, type Point } from "./survey";
import type { View } from "./world";

export async function surroundings(
  parts: Kit,
  material: T.ShaderMaterial,
  plants: { rain: T.BufferGeometry; shader: T.ShaderMaterial },
  small: boolean,
  codes: string[],
  refresh: () => void,
) {
  const [plan, stock, low] = await Promise.all([openPlan(), landscapePlan(), studies()]);
  const root = new T.Group();
  root.name = "Sunsuria City · Kota Warisan";
  const district = new T.Group();
  const board = regionalSurface(plan, stock, small);
  const streets = neighbourhoods(
    plan.buildings.filter(([, kind]) => !editions[kind]),
    parts,
    material,
  );
  const horizon = lowlands(plants.shader.uniforms, small);
  const verges = vergesAlong(stock, plants, small);
  const clear = boundaries(plan, stock);
  const fixtures = infrastructure(plan, stock, parts, material);
  const signs = signboards(plan.signs, material);
  root.add(horizon, streets.root, fixtures, verges.root, signs, district);

  // All ten overview assets are original Blender study meshes. Share a
  // stable site number across levels and keep the study until detail arrives.
  const items = await Promise.all(
    plan.landmarks.map(async (def: Landmark) => {
      const code = def[0],
        id = codes.includes(code) ? codes.indexOf(code) : codes.push(code) - 1;
      const study = await loadSite(def, plan.scale, material, id, low.get(code)!);
      const lot = plan.buildings.find(([, kind]) => kind === code)!;
      const box = bounds(lot[3][0]!);
      const station = new T.Group();
      station.name = code;
      station.add(study);
      district.add(station);
      let full: T.Mesh | undefined,
        loading: Promise<void> | undefined,
        retry = 0;
      let close = false;
      function choose(visible: boolean) {
        close = visible;
        if (full) {
          study.visible = !close;
          full.visible = close;
        }
      }
      function load(explicit = false) {
        if (full || (!explicit && performance.now() < retry)) return;
        return (loading ??= loadSite(def, plan.scale, material, id)
          .then((g) => {
            full = g;
            station.add(g);
            choose(close);
            refresh();
          })
          .catch((e) => {
            retry = performance.now() + 12000;
            throw e;
          })
          .finally(() => {
            loading = undefined;
          }));
      }
      function distance(p: Point) {
        return Math.hypot(
          Math.max(0, box.l - p.x, p.x - box.r),
          Math.max(0, box.t - p.z, p.z - box.b),
        );
      }
      function drop() {
        if (full) {
          study.visible = true;
          full.removeFromParent();
          full.geometry.dispose();
          full = undefined;
        }
      }
      return {
        code,
        choose,
        distance,
        load,
        drop,
        study,
        station,
        get active() {
          return full?.visible ? full : study;
        },
      };
    }),
  );
  function focus(v: View) {
    return projection(v.turn, v.elevation).ground(v.u, v.v);
  }
  function closeTo(p: Point, view: View | null, selection: string) {
    const feature = findPlace(selection);
    const selected = feature?.host || selection;
    const sorted = items.map((item) => ({ item, d: item.distance(p) })).sort((a, b) => a.d - b.d);
    const radius = view
      ? Math.min(215, Math.max(46, innerWidth / (8 * view.zoom)))
      : small
        ? 94
        : 148;
    const near = sorted.filter(
      ({ item, d }) =>
        (selected === item.code && !!view) || ((!view || view.zoom >= 0.245) && d < radius),
    );
    return { sorted, near };
  }
  async function prepare(p: Point, v: View | null = null, selection = "") {
    const { near } = closeTo(v ? focus(v) : p, v, selection);
    await Promise.all(near.map(({ item }) => item.load(true)));
  }
  let previous: Point | undefined,
    lastScale = -1,
    lastSelection = "",
    lastLandscape = false;
  let active = "";
  function update(eye: T.Vector3, view: View | null, selection: string, trees: boolean) {
    horizon.visible = !view;
    const p = view ? focus(view) : eye;
    verges.update(eye, trees, !!view);
    const scale = view?.zoom ?? 0;
    if (
      previous &&
      Math.abs(previous.x - p.x) + Math.abs(previous.z - p.z) < 5 &&
      lastScale === scale &&
      lastSelection === selection &&
      lastLandscape === trees
    )
      return;
    previous = { x: p.x, z: p.z };
    lastScale = scale;
    lastSelection = selection;
    lastLandscape = trees;
    streets.update(p, view ? view.zoom > 0.437 : eye.y < 91);
    const { sorted, near } = closeTo(p, view, selection);
    for (const { item, d } of sorted) {
      const need = near.some((n) => n.item === item);
      item.choose(need);
      if (need) void item.load()?.catch(() => {});
      else if (d > (small ? 275 : 405)) item.drop();
    }
    active = near.map((n) => n.item.code).join(" ");
  }
  function hint(p: Point) {
    const next = closeTo(p, null, "").sorted.find(
      ({ item, d }) => d < 280 && !downloads.has(editions[item.code]!),
    );
    return next && editions[next.item.code];
  }
  return {
    root,
    blocks: plan.blocks,
    board,
    clear,
    update,
    prepare,
    hint,
    get views() {
      return items.map((q) => q.active);
    },
    get active() {
      return active;
    },
    get detailed() {
      return items
        .filter((q) => q.active !== q.study)
        .map((q) => q.code)
        .join(" ");
    },
  };
}
