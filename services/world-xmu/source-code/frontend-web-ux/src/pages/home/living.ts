import { luxun } from "./luxun";
import type { Campus } from "./campus";
import { furongHalls, library, artCentre } from "./academic";
import { furongCanteen, qinyeCanteen } from "./dining";

// The public map supplies the footprint and collision surface. Local front
// normals point toward the pedestrian approach, not always toward the lake.
export function livingBuilding(c: Campus, id: number) {
  switch (id) {
    case 409154036:
      library(c);
      break;
    case 154987231:
      artCentre(c);
      break;
    case 560033614:
      furongCanteen(c);
      break;
    case 154987227:
      furongHalls(c, 1);
      break;
    case 154987221:
      furongHalls(c, 2);
      break;
    case 156166982:
      furongHalls(c, 3);
      break;
    case 154987217:
      furongHalls(c, 4);
      break;
    default:
      return false;
  }
  c.place();
  return true;
}
export function livingDistrict(c: Campus) {
  c.lot = "勤业餐厅";
  qinyeCanteen(c);
  c.lot = "三家村及校门附属";
  luxun(c);
  c.place();
}
