import type { Site } from "./landmark-sites";
import { promenades } from "./promenades";
import { verges } from "./verge";
import { outskirts } from "./outskirts";
import type { Kit } from "./kit";
import { surroundings } from "./surroundings";
import type * as T from "three";
import { gardens } from "./gardens";
import { terrain } from "./terrain";
import { ceremony } from "./ceremony";
import type { Light } from "./daylight";
import type { Land } from "./land";
import type { Plant } from "./plantings";

export function buildWalk(
  scene: T.Scene,
  land: Land,
  trees: Plant[],
  uniforms: Light,
  small: boolean,
  kit: Kit,
  material: T.Material,
  relief: ArrayBuffer,
) {
  const court = ceremony();
  const paths = promenades().build(kit, material);
  const grass = verges(land, uniforms, small);
  const greenery = gardens(trees, uniforms, small);
  const groundPlane = terrain(land, uniforms, small, trees);
  const { far, ground } = surroundings(land, uniforms, relief);
  const horizon = outskirts(kit, material, land, ground);
  scene.add(paths.root, grass.mesh, court.root, greenery.root, groundPlane.root, far, horizon);
  return {
    update(
      eye: T.Vector3,
      camera: T.Camera,
      plan: boolean,
      time: number,
      layer: string,
      site?: Site,
    ) {
      paths.root.visible =
        court.root.visible =
        groundPlane.root.visible =
        far.visible =
        horizon.visible =
          !plan;
      greenery.root.visible = !plan && layer !== "shell";
      const beauty = layer === "scene" || layer === "unfiltered" || layer === "contact";
      if (!plan && beauty) grass.update(eye);
      else grass.mesh.visible = false;
      if (plan) return;
      paths.update(eye, small);
      court.update(eye, time, false, site);
      groundPlane.update(eye, !beauty, camera);
      if (greenery.root.visible) greenery.update(eye, camera, false);
    },
  };
}
