import * as T from "three";
import { buildBridge } from "./bridge";
import type { Block, Street } from "./district-data";
import { grain, surfaces } from "./finishes";
import { foliage } from "./foliage";
import { island } from "./island";
import { tower } from "./jiangge";
import { Batch } from "./mesh";
import { park } from "./park";
import { buildings, oldStreets } from "./sandbox-blocks";
import { groves, separateGarden } from "./sandbox-green";
import { base } from "./sandbox-land";
import { fullSurvey } from "./survey-sheet";
import { hangSigns, type Fixtures } from "./workshop";

// At miniature scale the bases and rail posts still need to support their
// beams, but the carved GLB detail and its decoder belong to the street view.
function dress(root: T.Group, material: T.Material) {
  const trim = new Batch();
  root.traverse((o) => {
    const f = o.userData.fixtures as Fixtures | undefined;
    if (!f || !(o instanceof T.Group)) return;
    for (const {
      part,
      p: [x, y, z],
      color,
      size: s,
      angle,
    } of f.mounts) {
      if (part === "plinth") trim.pole(x, y, z, 0.376 * s, 0.275 * s, color, 8, 0.304 * s);
      if (part === "shaft")
        trim.box(x, y + 0.498 * s, z, 0.19 * s, 0.996 * s, 0.19 * s, color, angle);
      if (part === "bud") trim.pole(x, y + 0.989 * s, z, 0.164 * s, 0.163 * s, color, 6, 0.063 * s);
      if (part === "tail") trim.pole(x, y, z, 0.184 * s, 0.52 * s, color, 5, 0.045 * s);
      if (part === "finial") trim.pole(x, y, z, 0.34 * s, 0.79 * s, color, 7, 0.052 * s);
      if (part === "ang" || part === "gong")
        trim.box(x, y, z, 1.115 * s, 0.152 * s, 0.165 * s, color, angle);
    }
    // Only the large gateway and tower inscriptions resolve from overhead.
    f.signs = f.signs.filter(({ label }) => label === "阁江甫杜" || label === "太平老街");
    if (typeof document !== "undefined") hangSigns(o);
  });
  root.add(trim.finish("柱础、斗拱和脊饰", material));
}

export function miniature(rows: Block[], streets: Street[]) {
  const root = new T.Group();
  root.name = "长沙 · 湘江沙盘";
  const texture = grain();
  // Keep the game's filtered masonry, tile and window shaders, without its
  // moving, walker-centred contact patch. Shadows come from the viewer.
  const material = surfaces(texture, { texture, origin: new T.Vector2(-10000, -10000) });
  const leaf =
    typeof document === "undefined"
      ? new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      : foliage({ value: 0 });
  const vegetation = groves();
  const riverGarden = park(material, leaf),
    orange = island(material, leaf);
  separateGarden(riverGarden, vegetation, leaf);
  separateGarden(orange, vegetation, leaf);
  const bridge = new Batch();
  buildBridge(bridge);
  root.add(
    base(streets, material, texture),
    buildings(rows, material),
    tower().build("杜甫江阁", material),
    riverGarden,
    bridge.finish("橘子洲大桥", material),
    orange,
    oldStreets(material),
    vegetation,
  );
  dress(root, material);
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });
  return { root, vegetation };
}

export async function sandboxModel(): Promise<{ root: T.Group; vegetation: T.Group }> {
  const { rows, streets } = await fullSurvey();
  return miniature(rows, streets);
}
