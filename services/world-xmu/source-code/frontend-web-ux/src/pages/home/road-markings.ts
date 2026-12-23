import { inGateApproach } from "./gate-clearance";
import { crossesRoad, surfaceRoads } from "./paving";

// Main drives around Furong Lake and Shangxian, plus Daxue Road on the
// inland side of the coast. Side streets, promenades and stairs stay intact.
export const drives = new Set([
  151338226, 152570675, 152570698, 152570699, 155906971, 167145465, 183328694,
]);

// Paint in the base map's metre coordinates before its first GPU upload.
export function paintRoadMarkings(ctx: CanvasRenderingContext2D, high: boolean) {
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  for (const [id, width, raised, line] of surfaceRoads) {
    if (!drives.has(id) || raised || width < 8) continue;
    let length = 0,
      start = 0;
    let piece: Path2D | undefined;
    function end() {
      if (piece && length - start >= 12) {
        function stroke(w: number, color: string) {
          ctx.lineWidth = w;
          ctx.strokeStyle = color;
          ctx.stroke(piece!);
        }
        // A dark gutter and an inset pale shoulder, both inside the
        // surveyed width. First cover the old low-contrast centre line.
        ctx.setLineDash([]);
        stroke(width - 0.46, "#414a50");
        stroke(width - 1.07, "#ebe8d9");
        stroke(width - (high ? 2.48 : 2.7), "#4f5966");
        ctx.lineDashOffset = start;
        ctx.setLineDash([3.5, 4.5]);
        stroke(high ? 0.69 : 0.84, "#f9cf76");
      }
      piece = undefined;
    }
    for (let k = 1; k < line.length; k++) {
      const [x, z] = line[k - 1]!,
        [u, v] = line[k]!;
      const dx = u - x,
        dz = v - z,
        d = Math.hypot(dx, dz);
      const steps = Math.ceil(d / 1.75);
      for (let j = 0; j < steps; j++) {
        const t = (j + 0.5) / steps;
        const a = x + t * dx,
          b = z + t * dz;
        if (
          crossesRoad(a, b, id, width / 2 + 0.95) ||
          inGateApproach({ x: a, z: b }, width / 2 + 11) ||
          Math.hypot(a + 283.3, b - 155) < 64 ||
          Math.hypot(a + 810.2, b + 106.2) < 17
        )
          end();
        else {
          if (!piece) {
            start = length;
            piece = new Path2D();
            piece.moveTo(x + (dx * j) / steps, z + (dz * j) / steps);
          }
          if (j === steps - 1) piece.lineTo(u, v);
          else piece.lineTo(x + (dx * (j + 1)) / steps, z + (dz * (j + 1)) / steps);
        }
        length += d / steps;
      }
    }
    end();
  }
  ctx.restore();
}
