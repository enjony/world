import westParts from "../../../../data/survey/landmarks/museum-west.json" with { type: "json" };
import stationParts from "../../../../data/survey/landmarks/suzhou-north.json" with { type: "json" };
import tigerParts from "../../../../data/survey/landmarks/tiger-hill.json" with { type: "json" };
import { fitted } from "./sculta-parts";
import type { Landmark } from "./landmark";
import { station } from "./north-station";
import { west } from "./north-west";
import { tiger } from "./north-tower";

export const north: Landmark[] = [
  fitted(station, stationParts),
  fitted(west, westParts),
  fitted(tiger, tigerParts),
];
