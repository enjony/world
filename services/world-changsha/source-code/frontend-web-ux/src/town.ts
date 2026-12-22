import * as T from "three";
import {
  blockData,
  streetData,
  westData,
  districts,
  arrivalRadius,
  type Strip,
  type Block,
} from "./district-data";
import { inMarket } from "./views";
import { Batch, tone } from "./mesh";
import { batchBlock, ringOf } from "./blocks";
import { sample, type Pose } from "./geography";
import { roads } from "./terrain";
import { frontages } from "./frontages";
import { stock } from "./stock";
import { horizon, westRoad } from "./skyline";
import { addObstacle, Footprints } from "./walking";

export function town(material: T.Material, notify: () => void, progress: (n: number) => void) {
  const walls = new Footprints();
  const group = new T.Group();
  const details = stock(material, progress);
  const faces = frontages(material);
  const removeFar = horizon(group, material);
  let hall: Block | undefined,
    placeholder: T.Mesh | undefined,
    buildHall: ((row: Block) => void) | undefined;
  function onHall(build: (row: Block) => void) {
    buildHall = build;
    if (hall) build(hall);
    if (placeholder) {
      group.remove(placeholder);
      placeholder.geometry.dispose();
      placeholder = undefined;
    }
  }
  group.add(details.root, faces.root);
  addObstacle(walls.blocked);
  const complete = new Set<number>();
  const prefetched = new Set<number>();
  const palette = [0xd9c4af, 0xcac2b4, 0xcebcab, 0xdfded8, 0xe1d3ba, 0xc4ad9d, 0xbba697];
  let counter = 0;
  async function request(i: number, background: boolean, from?: Pose, signal?: AbortSignal) {
    if (complete.has(i)) return;
    const b = new Batch();
    if (i === 7) {
      const rows = await streetData(background, signal);
      signal?.throwIfAborted();
      if (complete.has(i)) return;
      roads(b, rows);
    } else {
      const blocks =
        i === 8
          ? await westData(background, signal)
          : await blockData(i as Strip, background, signal);
      signal?.throwIfAborted();
      // Warm only the bytes of a distant market strip. Leave its shop logic,
      // collision index and mesh construction until entering that district.
      if (background && i >= 1 && i <= 3 && (!from || !inMarket(from))) {
        prefetched.add(i);
        return;
      }
      const retail = i >= 1 && i <= 3 ? await import("./market-plan") : undefined;
      signal?.throwIfAborted();
      if (complete.has(i)) return;
      for (const row of blocks) {
        const [id, h, , flat] = row;
        const path = ringOf(flat),
          store = retail?.registerShop(path, h);
        walls.add(path);
        if (id === 1548347941) {
          hall = row;
          if (buildHall) buildHall(row);
          else {
            const distant = new Batch();
            batchBlock(distant, row, 0xb6aa93, 0x867560);
            placeholder = distant.finish("南厢轮廓", material);
            group.add(placeholder);
          }
          continue;
        }
        if (h > 140 || details.add(row)) continue;
        const c = store
          ? 0xa59b91
          : h > 57
            ? 0x758890
            : palette[Math.floor(sample(id) * palette.length)]!;
        if (!store) faces.include(row, c);
        b.surface = store ? 1 : h > 42 ? 11 : 10;
        batchBlock(b, row, c, tone(c, 0.64));
      }
      if (i === 8) westRoad(b);
      if (retail && !complete.has(-1)) {
        addObstacle(retail.marketBlocked);
        complete.add(-1);
      }
    }
    removeFar(i);
    complete.add(i);
    counter++;
    const mesh = b.finish(i === 7 ? "巷道" : "街区 " + i, material);
    mesh.castShadow = i !== 7;
    group.add(mesh);
    notify();
  }
  function needed(p: Pose, distance: number) {
    return districts(p, distance).filter(
      (i) => !complete.has(i) && (distance <= arrivalRadius || !prefetched.has(i) || inMarket(p)),
    );
  }
  // Demanding a strip starts 42 m out. If streaming cannot keep up, stop
  // before even the projecting shop fronts can surround the walker. The
  // street paint (7) has no bearing on whether the floor is safe.
  function missingWalls(x: number, z: number) {
    return districts({ x, z }, 1.5).some((i) => i !== 7 && !complete.has(i));
  }
  return {
    group,
    request,
    needed,
    missingWalls,
    onHall,
    focus: details.focus,
    nearbyModels: details.nearbyModels,
    faces,
    version: () => counter,
  };
}
