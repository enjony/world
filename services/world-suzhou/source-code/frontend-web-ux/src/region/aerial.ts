import * as T from "three";
import type { SkyFrame, SkyModel } from "@libraries/city-runtime/sky-view";
import { inTown } from "./stops";
import { elevation, slot, type Cell } from "./survey";

type Layer = { root: T.Group; vegetation?: T.Object3D };
const empty = () => new T.Group();
function windowFor(frame: SkyFrame) {
  const { x, z, angle, tilt, width, height } = frame;
  if (inTown(frame) && width < 1900 && height < 2650) return { key: "town", x, z, r: 0 };
  const depth = height / Math.max(0.35, Math.sin(tilt));
  const cos = Math.abs(Math.cos(angle)),
    sin = Math.abs(Math.sin(angle));
  const w = (width * cos + depth * sin) * 0.5,
    d = (width * sin + depth * cos) * 0.5;
  if (Math.max(w, d) > 4400 || w * d > 11e6) return { key: "wide", x, z, r: 0 };
  const step = width > 2400 ? 512 : 256;
  const u = Math.round(x / step) * step,
    v = Math.round(z / step) * step;
  const rx = Math.ceil((w + step * 0.6 + 130) / 512) * 512,
    rz = Math.ceil((d + step * 0.6 + 130) / 512) * 512;
  const close = width < 1550;
  return { key: [u, v, rx, rz, +close].join("_"), x: u, z: v, r: Math.max(rx, rz), rx, rz, close };
}

export function cityModel(scale: "sandbox" | "whitebox"): SkyModel {
  const white = scale === "whitebox";
  const root = empty(),
    plants = empty();
  root.add(plants);
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  let town: Layer | undefined, wide: Layer | undefined;
  let local: { root: T.Group; vegetation: T.Group; cells: Map<number, Cell> } | undefined;
  let current = "",
    pending: { key: string; controller: AbortController; job: Promise<void> } | undefined;
  let pause: (() => void) | undefined;
  function clear() {
    if (!local) return;
    for (const part of [local.root, local.vegetation]) {
      part.removeFromParent();
      part.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        else if (o instanceof T.Mesh) o.geometry.dispose();
      });
    }
    local = undefined;
  }
  function display(layer: Layer, detail: string, key: string) {
    root.clear();
    plants.clear();
    root.add(layer.root, plants);
    if (layer.vegetation) plants.add(layer.vegetation);
    current = key;
    model.detail = detail;
  }
  async function prepare(f: ReturnType<typeof windowFor>, signal: AbortSignal) {
    const { x, z, key } = f;
    pause?.();
    if (key === "town") {
      if (!town) {
        if (white) town = { root: (await import("../massing")).whiteModel() };
        else town = await (await import("../sandbox")).sandboxModel();
      }
      signal.throwIfAborted();
      clear();
      display(town, "pingjiang", key);
      return;
    }
    if (key === "wide") {
      wide ??= await (await import("./panorama")).panorama(white, material);
      signal.throwIfAborted();
      clear();
      display(wide, "six", key);
      return;
    }
    const [tiles, { sites }, { drawCell, drawLandmark }] = await Promise.all([
      import("./tiles"),
      import("./sites"),
      import("./blocks"),
    ]);
    signal.throwIfAborted();
    const ids = tiles.cellsNear(x, z, f.rx!, f.rz!);
    if (!ids.length) {
      wide ??= await (await import("./panorama")).panorama(white, material);
      signal.throwIfAborted();
      clear();
      display(wide, "six", key);
      return;
    }
    const [art, cells, green] = await Promise.all([
      sites(x, z, f.rx! + 245, f.rz! + 245, !white && f.close ? 510 : 0),
      Promise.all(ids.map((id) => tiles.readCell(id, signal))),
      white ? undefined : Promise.all([import("./dressing"), import("./surface")]),
    ]);
    signal.throwIfAborted();
    const layer = {
      root: empty(),
      vegetation: empty(),
      cells: new Map(cells.map((c) => [c.id, c])),
    };
    const mode = { scale, material, plain: material };
    for (const landmark of art) layer.root.add(drawLandmark(landmark, mode, !!landmark.detailed));
    let since = performance.now();
    for (const cell of cells) {
      layer.root.add(drawCell(cell, art, mode));
      if (performance.now() - since > 14) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        signal.throwIfAborted();
        since = performance.now();
      }
    }
    if (green) {
      const [{ dressing }, { Surface }] = green;
      const surface = new Surface(cells, art);
      layer.vegetation.add(dressing(surface, { x, z, yaw: 0, pitch: 0 }, material, true));
    }
    signal.throwIfAborted();
    clear();
    local = layer;
    display(layer, "blocks", key);
    pause = tiles.pauseWarm;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!signal.aborted && current === key && root.parent) tiles.warm(x, z, new Set(ids));
      }),
    );
  }
  const model: SkyModel = {
    root,
    vegetation: white ? undefined : plants,
    standby() {
      pending?.controller.abort();
      pending = undefined;
      pause?.();
    },
    elevation(x, z) {
      const cell = local?.cells.get(slot(x, z));
      return cell ? elevation(cell, x, z) : 0;
    },
    update(view) {
      const f = windowFor(view);
      if (pending?.key === f.key) return pending.job;
      if (pending) model.standby!();
      if (current === f.key) return;
      const controller = new AbortController();
      const job = prepare(f, controller.signal).finally(() => {
        if (pending?.controller === controller) pending = undefined;
      });
      pending = { key: f.key, controller, job };
      return job;
    },
  };
  return model;
}
