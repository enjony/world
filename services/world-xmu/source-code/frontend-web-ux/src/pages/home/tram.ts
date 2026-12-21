import * as T from "three";
import type { Game } from "./game";
import { underBridge } from "./geography";
import { carriage } from "./tram-car";
import { Parts, dark, emerald, gold, ivory, plate, steel } from "./tram-parts";
import { lineLength, railOverrun, railPoint, tramStops } from "./tram-ride";

function direction(a: ReturnType<typeof railPoint>, b: ReturnType<typeof railPoint>) {
  const dx = a.x - b.x,
    dz = b.z - a.z;
  return { yaw: Math.atan2(dz, dx), roll: Math.atan2(a.y - b.y, Math.hypot(dx, dz)) };
}

// Separate batches keep long stretches of the waterfront outside the frustum.
function track(root: T.Group, g: Game) {
  for (let start = -railOverrun; start < lineLength + railOverrun; start += 168) {
    const p = new Parts();
    for (let m = start; m < Math.min(lineLength + railOverrun, start + 168); m += 4) {
      const a = railPoint(m),
        b = railPoint(m + 4);
      const { yaw, roll } = direction(a, b);
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2,
        z = (a.z + b.z) / 2;
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      const segment = (v: number, h: number, depth: number, height: number, color: string) => {
        p.add(
          x + v * Math.sin(yaw),
          y + h,
          z + v * Math.cos(yaw),
          len + 0.067,
          height,
          depth,
          color,
          yaw,
          roll,
        );
      };
      segment(0, -0.56, 3.83, 0.74, "#98a7ac");
      segment(0, -0.902, 2.42, 0.41, "#637680");
      segment(0, -0.184, 3.32, 0.119, "#48545a");
      for (const s of [-1, 1]) {
        segment(s * 0.754, -0.046, 0.108, 0.119, "#bcc2be");
        segment(s * 1.85, -0.106, 0.18, 0.246, ivory);
        segment(s * 1.929, -0.43, 0.067, 0.134, emerald);
        const tie = railPoint(m + 2 + s);
        p.add(tie.x, tie.y - 0.128, tie.z, 0.245, 0.088, 2.41, "#837f75", yaw, roll);
      }
      segment(0, 5.13, 0.033, 0.035, dark);
      if (y < 3.1 && m > 13 && m < lineLength - 13)
        g.obstacles.push({ x, z, w: 4.06, d: 3.96, height: Math.max(0.33, y) });
      if ((m + railOverrun) % 28 !== 0) continue;
      // Clear the bridge below. The two transfer beams span that crossing.
      if (a.y > 1.45 && !underBridge(a.x, a.z)) {
        p.add(a.x, (a.y - 1.04) / 2, a.z, 0.972, a.y - 0.54, 0.972, "#99a3a8", 0, 0, 0, "rod");
        p.add(a.x, 0.23, a.z, 1.42, 0.83, 1.42, "#63717a", 0, 0, 0, "rod");
        p.add(a.x, a.y - 1.21, a.z, 2.46, 0.71, 3.32, "#c8c7bc", yaw);
        g.obstacles.push({ x: a.x, z: a.z, w: 2.2, d: 2.2, height: a.y });
      }
      const tx = a.x - 1.78 * Math.sin(yaw),
        tz = a.z - 1.78 * Math.cos(yaw);
      p.add(tx, a.y + 2.77, tz, 0.112, 5.58, 0.112, dark, yaw);
      p.add(
        a.x - 0.6 * Math.sin(yaw),
        a.y + 5.46,
        a.z - 0.6 * Math.cos(yaw),
        0.121,
        0.151,
        2.61,
        steel,
        yaw,
      );
      p.add(a.x, a.y + 5.29, a.z, 0.088, 0.35, 0.088, dark, yaw);
      p.add(tx, a.y + 4.77, tz, 0.188, 0.19, 0.188, "#ffda8a", 0, 0, 0, "lit");
    }
    p.mount(root);
  }
}

function platform(root: T.Group, g: Game, i: 0 | 1) {
  const station = tramStops[i];
  const group = new T.Group();
  group.position.set(station.x, 0, station.z);
  group.name = station.name + "站";
  root.add(group);
  const p = new Parts();
  p.add(0, -0.043, -0.72, 26.3, 0.175, 6.18, "#c4bbaa");
  for (let x = -13; x < 13; x++) p.add(x, 0.05, -0.72, 0.025, 0.013, 6.16, "#887e78");
  p.add(0, 0.057, 1.96, 26.2, 0.017, 0.383, gold);
  p.add(0, 0.057, 1.611, 26.2, 0.017, 0.073, ivory);
  for (let j = -45; j <= 45; j++) p.add(j * 0.287, 0.068, 1.96, 0.147, 0.016, 0.288, "#ffd969");
  for (const side of [-1, 1]) {
    const x = side * 9.44;
    p.add(x, 1.97, -2.83, 0.161, 3.95, 0.161, emerald);
    p.add(x, 3.97, -2.83, 3.8, 0.15, 0.38, ivory);
    p.add(x, 3.872, -2.83, 3.51, 0.063, 0.18, "#ffffd6", 0, 0, 0, "lit");
    p.add(x, 3.19, -2.83, 4.32, 1.156, 0.154, emerald);
    const name = (i ? "02   " : "01   ") + station.name;
    const english = i ? "YANWU   COAST" : "BAICHENG   BEACH";
    for (const d of [-1, 1])
      plate(group, name, english, x, 3.19, -2.83 + 0.084 * d, 4.19, 1.068, d < 0 ? Math.PI : 0);
    for (let j = 0; j < 4; j++) p.add(x, 0.524, -2.422 + j * 0.15, 3.32, 0.089, 0.132, "#af7348");
    for (const s of [-1, 1]) p.add(x + s * 1.29, 0.279, -2.224, 0.103, 0.536, 0.62, dark);
    g.obstacles.push({ x: station.x + x, z: station.z - 2.49, w: 3.27, d: 1.13, height: 1.18 });
    // Paint a boarding arrow on either side of the central exit.
    for (const s of [-1, 1])
      p.add(1.52 * side + s * 0.16, 0.079, 1.09, 0.106, 0.022, 0.548, ivory, -s * 0.72);
  }
  g.obstacles.push({ x: station.x, z: station.z + 4, w: 28, d: 3.63, height: 4.05 });
  p.mount(group);
}

export function tram(scene: T.Scene, game: Game) {
  const root = new T.Group();
  root.name = "厦大滨海观光电车";
  track(root, game);
  platform(root, game, 0);
  platform(root, game, 1);
  const { car, open } = carriage();
  root.add(car);
  scene.add(root);
  const ride = game.tram;
  const update = (t: number, hide: boolean) => {
    root.visible = !hide;
    if (hide) return;
    const m = ride.active
      ? ride.metres
      : game.subject.x > (tramStops[0].x + tramStops[1].x) / 2
        ? 0
        : lineLength;
    const p = railPoint(m);
    const { yaw, roll } = direction(railPoint(m - 6.74), railPoint(m + 6.74));
    car.position.set(p.x, p.y + (ride.active ? 0.009 * Math.sin(t * 7.3) : 0), p.z);
    car.rotation.set(0, yaw, roll, "YXZ");
    open(ride.active ? ride.doors : 1);
  };
  function follow(camera: T.PerspectiveCamera) {
    const q = ride.progress;
    const yaw = car.rotation.y;
    const { x, y, z } = car.position;
    const sweep = Math.sin(Math.PI * q);
    const offset = ride.direction * (12.1 + 5.4 * Math.sin(q * 2 * Math.PI));
    const side = (15.8 + 4.7 * sweep) * Math.max(1, 1.05 / camera.aspect);
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    camera.position.set(
      x + dx * side + dz * offset,
      y + 6.5 + 4.8 * sweep,
      z + dz * side - dx * offset,
    );
    camera.lookAt(x - ride.direction * dz * 1.34, y + 2.36, z + ride.direction * dx * 1.34);
    if (camera.fov !== 52) {
      camera.fov = 52;
      camera.updateProjectionMatrix();
    }
  }
  return { update, follow };
}
