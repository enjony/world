import tongliParts from "../../../../data/survey/landmarks/tongli.json" with { type: "json" };
import ciyunParts from "../../../../data/survey/landmarks/ciyun.json" with { type: "json" };
import bayParts from "../../../../data/survey/landmarks/bay.json" with { type: "json" };
import yanParts from "../../../../data/survey/landmarks/yan.json" with { type: "json" };
import { fitted } from "./sculta-parts";
import type { Landmark } from "./landmark";
import { bay } from "./south-bay";
import { ciyun } from "./south-ciyun";
import { tongli } from "./south-tongli";
import { yan } from "./south-yan";

export const south: Landmark[] = [
  fitted(yan, yanParts),
  fitted(bay, bayParts),
  fitted(tongli, tongliParts),
  fitted(ciyun, ciyunParts),
];
