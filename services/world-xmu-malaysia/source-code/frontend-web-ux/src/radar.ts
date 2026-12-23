import { chartNorth } from "./atlas";
import type { HallPlan } from "./hall-plan";
import type { Guide } from "./guide";
import { bridge, bridgeLength, bridgeWidth, shore, island } from "./landform";
import { frontages, type Place } from "./places";
import type { Explorer } from "./player";
import { ground, clamp, d6, d6Apron, type Point, type Pose } from "./survey";

// Reproject the existing oblique paving canvas once into metric X/Z space.
// A small copy lets the moving radar pan without reading back a WebGL frame.
function planView(plan: HTMLCanvasElement) {
  const tile = document.createElement("canvas");
  tile.width = 1400;
  tile.height = 1160;
  const c = tile.getContext("2d", { alpha: false })!;
  c.fillStyle = "#557a56";
  c.fillRect(0, 0, tile.width, tile.height);
  c.translate(740, 740);
  const o = ground(0, 0),
    x = ground(4864 / plan.width, 0),
    y = ground(0, 3072 / plan.height);
  c.save();
  c.transform(x.x - o.x, x.z - o.z, y.x - o.x, y.z - o.z, o.x, o.z);
  c.globalAlpha = 0.75;
  c.drawImage(plan, 0, 0);
  c.restore();
  c.fillStyle = "#72a9c2";
  c.beginPath();
  for (const p of shore) c.lineTo(p.x, p.z);
  c.closePath();
  c.fill();
  function rect(base: Pose, w: number, h: number) {
    c.save();
    c.translate(base.x, base.z);
    c.rotate(-base.yaw);
    c.fillRect(-w / 2, -h / 2, w, h);
    c.restore();
  }
  c.fillStyle = "#f8edd2";
  rect(bridge, bridgeLength, bridgeWidth);
  c.beginPath();
  c.arc(island.x, island.z, 15, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#304655";
  for (const { place, base, halfWidth, halfDepth } of frontages) {
    if (place.code === "bridge" || place.code === "field" || place.code === "courts") continue;
    rect(base, halfWidth * 2, halfDepth * 2);
  }
  c.beginPath();
  c.arc(d6.x, d6.z, d6Apron.inlay, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(island.x, island.z, 9, 0, Math.PI * 2);
  c.fill();
  return tile;
}

export type Chart = { plan: HTMLCanvasElement; readonly district?: HTMLCanvasElement };
export function radar(canvas: HTMLCanvasElement, chart: Chart) {
  const tile = planView(chart.plan);
  const c = canvas.getContext("2d", { alpha: false })!;
  const r = canvas.width / 2;
  let previous = "";
  return (
    player: Explorer,
    guide: Guide,
    point?: Place,
    floor?: HallPlan,
    exit?: ReturnType<HallPlan["exit"]>,
  ) => {
    const { x, z, yaw } = player;
    const path = guide.path ?? exit;
    const key = [
      x.toFixed(1),
      z.toFixed(1),
      yaw.toFixed(3),
      Math.round(player.height),
      point?.code,
      !!chart.district,
      !!floor,
      !!exit,
      path?.remaining.toFixed(1),
    ].join("/");
    if (previous === key) return;
    previous = key;
    c.fillStyle = "#557a56";
    c.fillRect(0, 0, r * 2, r * 2);
    c.save();
    c.translate(r, r);
    c.rotate(chartNorth);
    const scale = r / (floor ? 12 : 82 + clamp(player.height, 0, 180));
    c.scale(scale, scale);
    if (floor) {
      c.save();
      c.translate(-x, -z);
      floor.draw(c);
      c.restore();
    } else {
      c.drawImage(tile, -740 - x, -740 - z);
      // The street canvas is transparent over campus and already cached
      // for the ground shader. Draw only the visible part on the radar.
      if (chart.district) {
        const d = chart.district;
        const radius = Math.ceil((1.42 * r) / scale);
        const ratio = d.width / 3000;
        c.drawImage(
          d,
          (1500 + x - radius) * ratio,
          (1500 + z - radius) * ratio,
          2 * radius * ratio,
          2 * radius * ratio,
          -radius,
          -radius,
          2 * radius,
          2 * radius,
        );
      }
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    if (path) {
      c.beginPath();
      c.moveTo(0, 0);
      for (const p of path.points) c.lineTo(p.x - x, p.z - z);
      c.strokeStyle = "#07283eaa";
      c.lineWidth = 10 / scale;
      c.stroke();
      c.strokeStyle = "#ffdb58";
      c.lineWidth = 5 / scale;
      c.stroke();
    }
    const dot = (p: Point) => {
      const dx = p.x - x,
        dz = p.z - z,
        within = Math.max(1, (Math.hypot(dx, dz) * scale) / (r - 12));
      c.beginPath();
      c.arc(dx / within, dz / within, 8 / scale, 0, Math.PI * 2);
      c.fillStyle = "#ffd557";
      c.strokeStyle = "#293a34";
      c.lineWidth = 3 / scale;
      c.fill();
      c.stroke();
    };
    if (exit) {
      // Clamp only distant campus landmarks. Pinning an indoor exit
      // to the rim could place the dot behind the glazing on a bend.
      const sill = exit.points[exit.points.length - 1]!;
      if (Math.hypot(sill.x - x, sill.z - z) * scale < r - 12) dot(sill);
    } else if (point && !floor) dot(point.spawn);
    c.restore();
    c.save();
    c.translate(r, r);
    c.rotate(chartNorth - yaw);
    const field = c.createRadialGradient(0, 0, 3, 0, 0, r * 0.92);
    field.addColorStop(0, "#eafaff99");
    field.addColorStop(1, "#c9f5ff00");
    c.fillStyle = field;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r * 0.94, -Math.PI * 0.72, -Math.PI * 0.28);
    c.fill();
    c.beginPath();
    c.moveTo(0, -22);
    c.lineTo(16, 16);
    c.lineTo(0, 10);
    c.lineTo(-16, 16);
    c.closePath();
    c.fillStyle = "#fff";
    c.strokeStyle = "#152f43";
    c.lineWidth = 3.5;
    c.stroke();
    c.fill();
    c.restore();
  };
}
