import { baichengDetails } from "./postcard-baicheng";
import { tunnelGarden } from "./postcard-tunnel";
import { furongResidences } from "./postcard-furong";
import { shangxianDetails } from "./postcard-stands";
import { centralCourts } from "./postcard-courts";
import { songenTerrace } from "./postcard-terrace";
import { furongLake } from "./postcard-lake";
import { libraryForecourt } from "./library-forecourt";
import { furongWalks } from "./furong-walks";
import type { Campus } from "./campus";

// Build at the end of the existing scene so saved routes keep their original
// vegetation and the offline Blender lot schedule stays independent.
export function buildPostcardDetails(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const seed = c.seed;
  const base = c.base;
  c.base = undefined;
  furongLake(c);
  songenTerrace(c);
  furongWalks(c);
  centralCourts(c);
  shangxianDetails(c);
  furongResidences(c);
  tunnelGarden(c);
  baichengDetails(c);
  libraryForecourt(c);
  c.place();
  c.base = base;
  c.seed = seed;
}
