import { type Land, resolution, width, height, xMin, zMin } from "./land";
import { crossings } from "./crossings";
import { pool, wings, type Point } from "./survey";
import { places } from "./places";
import type { Journey } from "./journey";

// Paint the existing walk raster once. A crop for the player's location costs
// one small canvas copy. Turns only rotate the heading marker, never the map.
function baseMap(land: Land) {
  const step = 2,
    metres = step * resolution;
  const sheet = document.createElement("canvas");
  sheet.width = width / step;
  sheet.height = height / step;
  const g = sheet.getContext("2d")!;
  const image = g.createImageData(sheet.width, sheet.height);
  const colors = [
    0x637d6c, 0x739561, 0xefdebd, 0xa6b6af, 0x3b97aa, 0xbf7b5a, 0x589666, 0xd9cf9d, 0x7ea183,
    0x469278, 0x4193b5, 0xdbbf82, 0x436f54, 0xe4d8ba,
  ].map((v) => (v >> 16) | (v & 0xff00) | ((v & 255) << 16) | 0xff000000);
  const pixels = new Uint32Array(image.data.buffer);
  let n = 0;
  for (let row = 0; row < height; row += step) {
    const offset = row * width;
    for (let column = 0; column < width; column += step)
      pixels[n++] = colors[land.data[offset + column]!]!;
  }
  g.putImageData(image, 0, 0);
  g.scale(1 / metres, 1 / metres);
  g.translate(-xMin, -zMin);
  function block(p: Point, w: number, d: number, yaw: number, color: string) {
    g.save();
    g.translate(p.x, p.z);
    g.rotate(-yaw);
    g.fillStyle = color;
    g.fillRect(-w / 2, -d / 2, w, d);
    g.restore();
  }
  block(pool, pool.w, pool.d, 0, "#3694a7");
  for (const w of wings) block(w, w.w, w.d, w.yaw, "#354d55");
  for (const p of crossings) block(p, p.length, p.width, p.yaw, "#ffebc3");
  return { sheet, metres };
}

export function radar(canvas: HTMLCanvasElement, land: Land) {
  const { sheet, metres } = baseMap(land);
  const g = canvas.getContext("2d")!;
  const r = canvas.width / 2;
  // The north district is on the local +X axis.
  g.setTransform(0, -1, 1, 0, r, r);
  let lastX = Infinity,
    lastZ = Infinity,
    lastRadius = 0,
    lastCount = -1,
    lastHeading = NaN;
  return (j: Journey) => {
    const { x, z, yaw } = j.eye;
    const heading = Math.round((yaw * 180) / Math.PI) - 90;
    if (heading !== lastHeading) {
      canvas.parentElement!.style.setProperty("--bearing", heading + "deg");
      lastHeading = heading;
    }
    const radius = j.inAir ? 285 : j.mode === "bike" ? 170 : 119;
    if (
      radius === lastRadius &&
      j.stamps.size === lastCount &&
      Math.hypot(x - lastX, z - lastZ) < 0.66
    )
      return;
    lastX = x;
    lastZ = z;
    lastCount = j.stamps.size;
    lastRadius = radius;
    g.fillStyle = "#63836b";
    g.fillRect(-r, -r, 2 * r, 2 * r);
    g.drawImage(
      sheet,
      (x - radius - xMin) / metres,
      (z - radius - zMin) / metres,
      (2 * radius) / metres,
      (2 * radius) / metres,
      -r,
      -r,
      2 * r,
      2 * r,
    );
    for (const p of places) {
      const u = ((p.x - x) * r) / radius,
        v = ((p.z - z) * r) / radius;
      if (Math.hypot(u, v) > r - 6) continue;
      g.fillStyle = j.stamps.has(p.id) ? "#73eed4" : "#ffcf55";
      g.strokeStyle = "#243746";
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(u, v, 6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  };
}
