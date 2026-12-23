import { setBreeze } from "./planting";
import * as T from "three";
import type { Pose } from "../geography";
import { cityMaterial } from "./materials";
import { drawCell, drawLandmark, dispose } from "./blocks";
import { Surface } from "./surface";
import { slot } from "./survey";
import { sites } from "./sites";
import { pauseWarm, readCell, tileIds, warm } from "./tiles";
import { dressing, vicinity } from "./dressing";
import { stopAt } from "./stops";

export async function prepare(p: Pose, signal?: AbortSignal) {
  const ids = tileIds(p.x, p.z, 975);
  const [cells, art] = await Promise.all([
    Promise.all(ids.map((id) => readCell(id, signal))),
    sites(p.x, p.z, 1580, 1580, 740),
  ]);
  signal?.throwIfAborted();
  return { surface: new Surface(cells, art), x: p.x, z: p.z };
}

type Landing = Awaited<ReturnType<typeof prepare>>;
type Context = {
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  clock: { value: number };
  stone: T.Material;
  notice(text: string): void;
  invalidate(): void;
  retryAt(time: number): void;
};
export function landscape({ scene, canvas, clock, stone, notice, invalidate, retryAt }: Context) {
  const root = new T.Group();
  root.visible = false;
  scene.add(root);
  const material = cityMaterial(clock);
  const mode = { scale: "walk" as const, material, plain: material };
  const tiles = new Map<number, T.Group>();
  const landmarks = new Map<string, T.Mesh>();
  let surface: Surface, green: T.Group | undefined;
  let x = Infinity,
    z = Infinity,
    tx = Infinity,
    tz = Infinity;
  let pending: AbortController | undefined;
  let retry = 0,
    preload = false;
  function cancel() {
    pending?.abort();
    pending = undefined;
    pauseWarm();
  }
  function install(next: Landing) {
    cancel();
    const before = surface;
    surface = next.surface;
    x = next.x;
    z = next.z;
    retry = 0;
    const revise =
      before &&
      before.landmarks.map((l) => l.id).join() != surface.landmarks.map((l) => l.id).join();
    for (const [id, g] of tiles)
      if (!surface.cells.has(id) || revise) {
        dispose(g);
        tiles.delete(id);
      }
    for (const [id, cell] of surface.cells) {
      if (tiles.has(id)) continue;
      const tile = drawCell(cell, surface.landmarks, mode);
      tiles.set(id, tile);
      root.add(tile);
    }
    for (const [id, mesh] of landmarks)
      if (
        !surface.landmarks.some((l) => l.id === id && !!l.detailed === !!mesh.userData.detailed)
      ) {
        dispose(mesh);
        landmarks.delete(id);
      }
    for (const site of surface.landmarks)
      if (!landmarks.has(site.id)) {
        const mesh = drawLandmark(site, { ...mode, material: stone }, !!site.detailed);
        mesh.userData.detailed = site.detailed;
        landmarks.set(site.id, mesh);
        root.add(mesh);
      }
    if (green) {
      dispose(green);
      green = undefined;
    }
    preload = true;
    canvas.dataset.cells = String(tiles.size);
    canvas.dataset.landmarks = [...landmarks.keys()].join(",");
    invalidate();
  }
  function update(p: Pose, now: number) {
    setBreeze(now / 1000);
    if (!surface) return;
    if (preload) {
      preload = false;
      warm(p.x, p.z, new Set(surface.cells.keys()));
    }
    if (!pending && now >= retry && Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) > 255) {
      const controller = new AbortController();
      pending = controller;
      void prepare({ ...p }, controller.signal)
        .then((destination) => {
          if (pending !== controller) return;
          if (
            destination.surface.cells.size === surface.cells.size &&
            [...surface.cells.keys()].every((k) => destination.surface.cells.has(k)) &&
            destination.surface.landmarks.map((l) => l.id + Number(!!l.detailed)).join() ===
              surface.landmarks.map((l) => l.id + Number(!!l.detailed)).join()
          ) {
            x = destination.x;
            z = destination.z;
            pending = undefined;
            preload = true;
            invalidate();
          } else install(destination);
        })
        .catch(() => {
          if (pending === controller) {
            pending = undefined;
            retry = performance.now() + 4000;
            retryAt(retry);
            notice("街区暂未载入，正在重试");
          }
        });
    }
    populate(p);
  }
  function populate(p: Pose) {
    if (!green || Math.hypot(p.x - tx, p.z - tz) > 47) {
      tx = p.x;
      tz = p.z;
      if (green) dispose(green);
      green = dressing(surface, p, material);
      root.add(green);
      invalidate();
    }
  }
  function show(visible: boolean) {
    if (root.visible === visible) return;
    root.visible = visible;
    if (!visible) cancel();
    invalidate();
  }
  function label(p: Pose) {
    const district = surface.district(p.x, p.z) ?? "苏州";
    const spot = stopAt(p);
    if (spot && spot.district === district) return spot;
    const name = surface.sample(p.x, p.z, p.under).name;
    if (name) return { name, district };
    return { name: district, district: "苏州漫游" };
  }
  return {
    install,
    update,
    populate,
    show,
    label,
    loaded: (x: number, z: number) => surface?.cells.has(slot(x, z)) ?? false,
    district: (x: number, z: number) => surface?.district(x, z),
    walkable: (x: number, z: number, under?: boolean) => surface?.walkable(x, z, under) ?? false,
    grade: (x: number, z: number, under?: boolean) => surface?.grade(x, z, under) ?? 0,
    nearby(ctx: CanvasRenderingContext2D, x: number, z: number) {
      if (!surface) return;
      for (const c of surface.cells.values()) vicinity(ctx, c, x, z, surface);
    },
  };
}
