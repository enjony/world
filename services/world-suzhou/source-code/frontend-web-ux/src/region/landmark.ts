import type { Kit } from "./sculta-parts";
import type { Point } from "../geography";
import type { Batch } from "../mesh";
import type { BufferGeometry, Object3D } from "three";
import type { Building } from "./survey";
export type Sign = {
  at: [number, number, number];
  angle: number;
  w: number;
  h: number;
  title: string;
  color: string;
  brand?: boolean;
  ink?: string;
};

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
  signs?: Sign[];
  lettering?(signs: Sign[]): Object3D;
  keepClear?(x: number, z: number): boolean;
  passage?(x: number, z: number): { height: number; covered: boolean; clear: boolean } | undefined;
  excavate?(geo: BufferGeometry, origin: Point, size: number): void;
  facade?(b: Batch, building: Building, white: boolean): boolean;
  detailFacade?(b: Batch, building: Building, x: number, z: number): boolean;
  paving?(b: Batch, white: boolean, detail: boolean): void;
  draw(batch: Batch, detail: boolean, parts?: Kit): void;
}
