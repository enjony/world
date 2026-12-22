import * as T from "three";
import { terrainHeight } from "./relief";

// A bowed bamboo spar, six panels on each wing and two silk streamers.
// Coordinates are metres in the plane of the spar. The line runs out of
// frame to the left of the lens, so the kite always has a visible tether.
function wings() {
  const vertices: number[] = [],
    colors: number[] = [];
  const pigment = new T.Color();
  type Pin = [number, number];
  const vermilion = 0xf44b29,
    indigo = 0x173e62,
    yellow = 0xffc139,
    white = 0xfff6d1;
  for (const s of [1, -1]) {
    function triangle(color: number, ...pins: [Pin, Pin, Pin]) {
      pigment.setHex(color);
      for (const [u, v] of pins) {
        vertices.push(u * s, v, -0.115 * u * u - 0.046 * v * v);
        colors.push(pigment.r, pigment.g, pigment.b);
      }
    }
    const nose: Pin = [0, 0.92],
      tip: Pin = [1.24, 0.12],
      tail: Pin = [0, -0.985];
    triangle(white, nose, [0, 0.31], tip);
    triangle(vermilion, [0, 0.31], [0, 0.11], tip);
    triangle(indigo, [0, 0.11], [0.38, -0.09], tip);
    triangle(yellow, [0, 0.11], [0.38, -0.09], tail);
    triangle(white, [0.38, -0.09], tip, [0.91, -0.495]);
    triangle(vermilion, [0.38, -0.09], [0.91, -0.495], [0.65, -0.36]);
    triangle(indigo, [0.38, -0.09], [0.65, -0.36], tail);
  }
  const surface = new T.BufferGeometry();
  surface.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  surface.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(surface, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }));
}

function streamer(side: number) {
  const sections = 30;
  const cloth = new T.PlaneGeometry(1, 1, 1, sections);
  const path = cloth.getAttribute("position") as T.BufferAttribute;
  path.setUsage(T.DynamicDrawUsage);
  const mesh = new T.Mesh(
    cloth,
    new T.MeshBasicMaterial({ color: side > 0 ? 0xff5126 : 0xffc228, side: T.DoubleSide }),
  );
  mesh.frustumCulled = false;
  return {
    mesh,
    flutter(t: number, turn: number) {
      for (let i = 0; i <= sections; i++) {
        const d = i / sections;
        const u =
          0.89 * side + (turn + d * side * 0.28 + 0.22 * Math.sin(10 * d - 4.2 * t + side)) * d;
        const y = -0.44 - 2.24 * d;
        const z = -0.11 + d * (0.22 * Math.sin(d * 8 - t * 3) - 0.68);
        const a = d * 9 - t * 2.2;
        const w = (1 - 0.66 * d) * 0.052;
        path.setXYZ(2 * i, u - w * Math.cos(a), y, z + w * Math.sin(a));
        path.setXYZ(2 * i + 1, u + w * Math.cos(a), y, z - w * Math.sin(a));
      }
      path.needsUpdate = true;
    },
  };
}
export function paperKite() {
  const group = new T.Group(),
    wing = wings();
  const tails = [streamer(-1), streamer(1)];
  group.name = "白城纸鸢";
  group.add(wing, ...tails.map((t) => t.mesh));
  const thread = new T.BufferGeometry();
  const curve = new T.BufferAttribute(new Float32Array(17 * 3), 3);
  curve.setUsage(T.DynamicDrawUsage);
  thread.setAttribute("position", curve);
  const line = new T.Line(
    thread,
    new T.LineBasicMaterial({ color: 0xffebbb, transparent: true, opacity: 0.73 }),
  );
  line.frustumCulled = false;
  group.add(line);
  const x = -234,
    z = 296,
    y = terrainHeight(x, z) + 1.68;
  const azimuth = -0.94,
    reach = 13.6;
  const dx = Math.sin(azimuth),
    dz = Math.cos(azimuth);
  const tie = new T.Vector3(x + dz * 2.2, y - 0.47, z - dx * 2.2);
  const anchor = new T.Vector3();
  const centre = new T.Vector3(x + reach * dx, y + 2.51, z + reach * dz);
  return {
    group,
    wing,
    camera: [x, y, z, centre.x, centre.y, centre.z, 29] as const,
    animate(t: number, lift: number) {
      const sway = Math.sin(t * 0.76) * 2.39 + 0.56 * Math.cos(t * 1.32);
      const wind = Math.cos(t * 0.76);
      wing.position.copy(centre);
      wing.position.x += sway * dz + lift * dx;
      wing.position.z += -sway * dx + lift * dz;
      wing.position.y += -1.06 + lift * 3.56 + 0.56 * Math.cos(t * 1.52);
      wing.rotation.set(
        0.21 + 0.075 * wind,
        azimuth + Math.PI,
        -wind * 0.296 + 0.107 * Math.sin(t * 2),
        "YXZ",
      );
      for (const tail of tails) {
        tail.mesh.position.copy(wing.position);
        tail.mesh.quaternion.copy(wing.quaternion);
        tail.flutter(t, 0.83 * wind);
      }
      for (let j = 0; j <= 16; j++) {
        const u = j / 16;
        anchor.lerpVectors(tie, wing.position, u);
        curve.setXYZ(j, anchor.x, anchor.y - (0.88 - lift * 0.52) * u * (1 - u), anchor.z);
      }
      curve.needsUpdate = true;
    },
  };
}
