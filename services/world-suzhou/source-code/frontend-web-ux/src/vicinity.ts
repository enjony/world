import { profile, dongbei, entryWay, bridges, houses, transform, type Point } from "./geography";
import type { ParkSurvey } from "./terrain";

// Reuse the park only after its district is available to the walker.
export function vicinity(garden: () => ParkSurvey | undefined) {
  return {
    scale: 2.95,
    water: [
      [
        ...profile.map(([z, x]): Point => [x, z]),
        ...profile.map(([z, , x]): Point => [x, z]).reverse(),
      ],
    ],
    roads: [dongbei, profile.map(([z, , , x]): Point => [x, z])],
    lanes: [
      entryWay,
      ...bridges.map((b) => [-1, 1].map((s) => transform(b.x, b.z, b.axis, (s * b.length) / 2, 0))),
    ],
    extra(ctx: CanvasRenderingContext2D, x: number, z: number) {
      ctx.fillStyle = "#c4b189";
      for (const h of houses) {
        if (Math.abs(x - h.x) > 105 || Math.abs(z - h.z) > 105) continue;
        ctx.save();
        ctx.translate(h.x, h.z);
        ctx.rotate(h.angle);
        ctx.fillRect(-h.width / 2, -h.depth / 2, h.width, h.depth);
        ctx.restore();
      }
      const park = garden();
      if (!park || z > -1040) return;
      ctx.fillStyle = "#5caaaf";
      ctx.strokeStyle = "#d1caa5";
      ctx.lineWidth = 2;
      for (const [ring] of park.ponds) {
        ctx.beginPath();
        for (const point of ring!) ctx.lineTo(...point);
        ctx.fill();
      }
      ctx.beginPath();
      for (const [, , path] of park.paths) {
        ctx.moveTo(...path[0]!);
        for (const p of path) ctx.lineTo(...p);
      }
      ctx.stroke();
    },
  };
}
