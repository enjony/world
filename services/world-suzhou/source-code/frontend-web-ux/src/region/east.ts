import skywalkParts from "../../../../data/survey/landmarks/skywalk.json" with { type: "json" };
import scacParts from "../../../../data/survey/landmarks/scac.json" with { type: "json" };
import ifsParts from "../../../../data/survey/landmarks/ifs.json" with { type: "json" };
import trim, { decorate } from "./gate-trim";
import { fitted } from "./sculta-parts";
import type { Landmark } from "./landmark";
import { orient } from "./east-gate";
import { ifs } from "./east-ifs";
import { scac } from "./east-arts";
import { skywalk } from "./east-walk";

export const east: Landmark[] = [
  fitted(orient, trim, decorate),
  fitted(ifs, ifsParts),
  fitted(scac, scacParts),
  fitted(skywalk, skywalkParts),
];
