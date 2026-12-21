import { hall, stand, sections } from "../frontend-web-ux/src/pages/home/shangxian.ts";
// Run with Bun. Serialize the resolved campus polygons, including the revised cove and
// the locally surveyed approaches that are not represented in the OSM extract.
import mooring from "../frontend-web-ux/src/pages/home/mooring.json";
import { map } from "../frontend-web-ux/src/pages/home/geography.ts";
import { gates } from "../frontend-web-ux/src/pages/home/gates.ts";
import { gatePaths } from "../frontend-web-ux/src/pages/home/gate-paving.ts";
import {
  eastPaths,
  residencePlan,
  staffPlan,
  coastalHousing,
  academics,
} from "../frontend-web-ux/src/pages/home/east-plan.ts";
import { artsApproach } from "../frontend-web-ux/src/pages/home/haibin-plan.ts";
import { artsWalk } from "../frontend-web-ux/src/pages/home/arts-plan.ts";
import { damWalk, upperWalk } from "../frontend-web-ux/src/pages/home/reservoir-loop.ts";
import { east, west } from "../frontend-web-ux/src/pages/home/relief.ts";
import {
  BaichengWalk,
  crest,
  paving,
  segments,
} from "../frontend-web-ux/src/pages/home/baicheng-walk.ts";
// Send a dimensionless rise profile. The fit will sample the new grid at
// each landing and must not inherit endpoint heights from the previous run.
const bridge = new BaichengWalk();
const baicheng = {
  crest,
  paving,
  length: bridge.length,
  fraction: Array.from({ length: segments + 1 }, (_, i) => bridge.fraction(i / segments)),
};
console.log(
  JSON.stringify({
    mooring,
    baicheng,
    jiannan: { hall, stand, sections },
    map,
    artsApproach,
    artsWalk,
    gates,
    gatePaths,
    east,
    west,
    shores: [damWalk, upperWalk],
    plan: { eastPaths, residencePlan, staffPlan, coastalHousing, academics },
  }),
);
