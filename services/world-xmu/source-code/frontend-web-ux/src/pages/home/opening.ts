import * as T from "three";
import { gateGardens } from "./gate-gardens";
import { Campus, roof, type FoliageMaterials } from "./campus";
import { dananGate } from "./danan-gate";
import { dananBus } from "./danan-bus";
import { gateDetails } from "./danan-details";
import { ground, walls, segments } from "./terrain";
import { map, span, spawn, type Outline } from "./geography";
import { terrainHeight } from "./relief";
import type { Game, Point } from "./game";
import { gateRadius } from "./siming-transfer";

export function nearGate(p: Point) {
  // Keep the gate playable while the district streams. Its first fitted
  // porch starts 79 m away. A saved pose there needs the district before
  // movement, including on a connection that disables speculative loads.
  return Math.hypot(p.x - spawn.player.x, p.z - spawn.player.z) < gateRadius - 30;
}

export function buildGate(
  scene: T.Scene,
  game: Game,
  high: boolean,
  roadMap: T.CanvasTexture,
  foliage?: FoliageMaterials,
) {
  const c = Campus.forWorld(scene, game, high);
  ground(scene, game, roadMap, true);
  for (const [id, height, outline] of map.buildings) {
    if (id !== 1486350758 && map.buildingUses[id] !== "stadium") walls(game, outline, height);
    if (id === 1345636219) openingSchool(c, outline, height);
  }
  c.lot = "大南校门";
  dananGate(c);
  dananBus(c);
  c.lot = "";
  for (const [id, w, , points] of map.roads)
    if (points.some(([x, z]) => Math.hypot(x - spawn.player.x, z - spawn.player.z) < 175))
      street(c, id, w, points);
  c.lot = "三家村及校门附属";
  gateGardens(c);
  c.lot = "";
  gateDetails(c);
  c.flush(foliage);
}

// The rear of Nanqiang 2 is visible from the hill just inside the gate.
// Its classrooms and roof arrive with the district. Keep the same outline
// under the retained eaves while that download is paused or in progress.
// These temporary batches leave with the gate trees, without adding walls
// to the movement or rooftop indexes or importing the classroom module.
function openingSchool(c: Campus, p: Outline, height: number) {
  const centre = span(p);
  c.base = terrainHeight(centre.x, centre.z);
  const floor = height / 4;
  let long = 0,
    yaw = 0;
  segments([...p, p[0]!], (x, z, width, angle) => {
    c.place(x, z, angle);
    if (width > long) {
      long = width;
      yaw = angle;
    }
    c.support(0, height / 2, 0, width + 0.12, height, 0.28, "#ded3bf");
    c.box(0, floor * 3, 0, width + 0.15, 2 * floor, 0.34, "#a56a50");
    const n = Math.floor(width / 4);
    for (let j = 0; j < 4; j++) {
      const y = (j + 0.52) * floor;
      for (let k = 0; k < n; k++) {
        const u = width * ((k + 0.5) / n - 0.5);
        c.box(u, y, 0, 2.16, 1.94, 0.41, "#435962");
      }
      c.box(0, floor * (j + 1) - 0.13, 0, width + 0.35, 0.23, 0.63, "#dfd3bb");
    }
  });
  const cs = Math.cos(yaw),
    sn = Math.sin(yaw);
  const b = span(p.map(([x, z]) => [x * cs - z * sn, x * sn + z * cs]));
  c.place(b.x * cs + b.z * sn, -b.x * sn + b.z * cs, yaw);
  c.box(0, height + 0.1, 0, b.w + 0.88, 0.35, b.d + 0.88, "#795542");
  c.add(roof, 0, height + 1.61, 0, b.w / 2 + 0.54, 2.81, b.d / 2 + 0.54, "#386454");
  c.place();
  c.base = undefined;
}

export function street(c: Campus, id: number, w: number, p: Outline) {
  const avenue = [167145465, 155906971, 151338226, 152570698, 152570699, 167145464].includes(id);
  segments(p, (x, z, len, a) => {
    c.place(x, z, a);
    if (avenue)
      for (let i = 7; i < len - 6; i += 14) {
        for (const side of [-1, 1]) {
          const px = i - len / 2,
            pz = side * (w / 2 + 2.23);
          const at = c.project(px, pz);
          if (
            Math.hypot(at.x + 722, at.z + 320) < 38 ||
            Math.hypot(at.x + 745, at.z + 510) < 42 ||
            c.game.solid(at.x, at.z, 1)
          )
            continue;
          const byChengfeng = id === 152570699 && Math.hypot(at.x + 704.41, at.z + 368.21) < 1;
          const moved = id === 151338226 && Math.hypot(at.x + 987.92, at.z + 220.89) < 8;
          // Keep the tree on the verge, outside the junction with 151338203.
          const junction = id === 167145465 && Math.hypot(at.x + 378.56, at.z + 37.35) < 1;
          // The first tree after each of these two junctions stands in the
          // turning lane of the lake road or of the upper Baicheng road.
          const fork =
            (id === 167145464 && Math.hypot(at.x + 1024, at.z + 648) < 12) ||
            (id === 167145465 &&
              (Math.hypot(at.x + 467.65, at.z + 374.59) < 1 ||
                Math.hypot(at.x + 286.55, at.z - 71.14) < 1));
          c.tree(
            px + (fork ? 6 : junction ? -7 : byChengfeng ? 5 : moved ? 8 : 0),
            pz,
            id !== 167145464 && i % 3 !== 1,
            1.46,
          );
        }
      }
    c.place();
  });
}
