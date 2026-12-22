import type { Kit } from "./sculta-parts";
import type { Point } from "../geography";
import type { Batch } from "../mesh";

/** All footprints are in the same metre grid as Pingjiang Road. */
export interface Landmark {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  exclude: Point[][];
  solid: Point[][];
  spawn: [x: number, z: number, yaw: number, pitch: number];
  detailed?: boolean;
  trees?: Point[];
  courts?: Point[][];
  openSpace?: Point[][];
  paving?(b: Batch, white: boolean, detail: boolean): void;
  draw(batch: Batch, detail: boolean, parts?: Kit): void;
}
