import { survey, type Point } from "./geography";

export const vicinity = {
  scale: 1.05,
  water: [
    [
      ...survey.shore,
      [-134, 2840] as Point,
      [-1610, 2840] as Point,
      ...survey.west,
      [-774, -3250] as Point,
    ],
  ],
  islands: [survey.island],
  roads: [
    survey.avenue,
    survey.southLanes,
    survey.northLanes,
    survey.wuyi,
    survey.jiefang,
    survey.xihu,
  ],
  lanes: [
    survey.eastRamp,
    survey.islandRamp,
    survey.taiping,
    survey.pozi,
    survey.shore,
    survey.southGallery,
    survey.northGallery,
  ],
  extra(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#a8855f";
    ctx.fillRect(-14.4, -17.15, 28.8, 34.3);
    ctx.fillStyle = "#dac3a1";
    ctx.fillRect(-11, -14, 22, 28);
  },
};
