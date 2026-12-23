import * as T from "three";
import { Finish, num } from "./kit";
import { clamp, type XYZ } from "./survey";
import { support } from "./landform";
import type { Eye } from "./world";
import type { Explorer } from "./player";

export type Rider = Pick<Explorer, "feet" | "speed" | "moved" | "steady"> & {
  nav?: Explorer["nav"];
};
const pi = Math.PI,
  radius = 0.338,
  front = 0.69,
  rear = 0.421,
  wheelbase = front + rear;
const enamel = 0x126e6c,
  black = 0x242427,
  alloy = 0xc4c9c5,
  steel = 0x767b82,
  leather = 0x8f4b2e,
  brass = 0xd99542;
const axis = new T.Vector3(0, 1, 0),
  pivot = new T.Vector3(0, 0.809, -0.548);
const steeringAxis = pivot
  .clone()
  .sub(new T.Vector3(0, radius, -front))
  .normalize();

// Build one indexed mesh per independently moving part. The campus
// material supplies the same sunlight, shadow and evening exposure.
function batch(material: T.Material, small: boolean) {
  const positions: number[] = [],
    normals: number[] = [],
    day: number[] = [],
    paint: number[] = [],
    ids: number[] = [];
  const sides = small ? 10 : 14;
  function add(shape: T.BufferGeometry, color: number) {
    const start = positions.length / 3,
      p = shape.getAttribute("position"),
      n = shape.getAttribute("normal");
    const rgb = num(color);
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      day.push(...rgb);
      paint.push(0, 0, 0, color === leather || color === black ? Finish.Plaster : Finish.Steel);
    }
    for (const i of shape.index!.array) ids.push(start + i);
    shape.dispose();
  }
  function rod(a: XYZ, b: XYZ, r: number, color: number, end = r, count = sides) {
    const delta = new T.Vector3(...b).sub(new T.Vector3(...a));
    const g = new T.CylinderGeometry(end, r, delta.length(), count);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis, delta.normalize()));
    add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color);
  }
  function bend(points: XYZ[], r: number, color: number) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(
      new T.TubeGeometry(curve, (small ? 3 : 5) * points.length, r, r < 0.005 ? 5 : sides),
      color,
    );
  }
  function dome(p: XYZ, w: number, h: number, d: number, c: number) {
    add(new T.SphereGeometry(1, sides + 4, small ? 8 : 12).scale(w, h, d).translate(...p), c);
  }
  function mesh(name: string) {
    const g = new T.BufferGeometry();
    for (const [key, data] of Object.entries({
      position: positions,
      normal: normals,
      day,
      illustration: paint,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(data, key === "illustration" ? 4 : 3));
    g.setIndex(ids);
    const part = new T.Mesh(g, material);
    part.name = name;
    return part;
  }
  return { add, rod, bend, dome, mesh };
}
type Parts = ReturnType<typeof batch>;

function handlebar(b: Parts, small: boolean) {
  // Swept riser, split stem clamp and two sets of brake cables.
  b.rod([0, 1.135, -0.452], [0, 1.222, -0.635], 0.023, enamel, 0.018);
  b.rod([0, 1.208, -0.605], [0, 1.216, -0.622], 0.0195, alloy);
  b.rod([-0.027, 1.222, -0.635], [0.027, 1.222, -0.635], 0.026, black);
  b.rod([0, 1.132, -0.453], [0, 1.174, -0.44], 0.018, black);
  b.rod([0, 1.174, -0.44], [0, 1.177, -0.439], 0.016, steel);
  b.rod([0, 1.177, -0.439], [0, 1.18, -0.438], 0.007, black, 0.007, 6);
  for (const s of [-1, 1]) {
    b.bend(
      [
        [0, 1.222, -0.635],
        [0.085 * s, 1.222, -0.635],
        [0.148 * s, 1.267, -0.615],
        [0.19 * s, 1.27, -0.59],
        [0.319 * s, 1.27, -0.532],
      ],
      0.012,
      alloy,
    );
    for (const z of [-0.648, -0.622])
      b.rod([s * 0.016, 1.235, z], [s * 0.016, 1.246, z], 0.004, alloy, 0.004, 6);
    const grip = (x: number): XYZ => [x * s, 1.27, -0.59 + (x - 0.19) * 0.45];
    b.rod(grip(0.183), grip(0.321), 0.017, leather, 0.019);
    for (const x of [0.183, 0.314]) b.rod(grip(x), grip(x + 0.008), 0.02, alloy);
    for (let i = 0; i < (small ? 6 : 12); i++) {
      const x = 0.199 + i * (small ? 0.018 : 0.009);
      b.rod(
        grip(x),
        grip(x + 0.0018),
        0.0178 + (x - 0.19) * 0.014,
        0x66351f,
        0.0178 + (x - 0.19) * 0.014,
        10,
      );
    }
    b.rod(grip(0.159), grip(0.183), 0.02, black);
    b.rod(grip(0.169), [s * 0.183, 1.246, -0.65], 0.014, black, 0.012);
    b.rod([s * 0.183, 1.245, -0.65], [s * 0.183, 1.259, -0.65], 0.006, steel, 0.006, 6);
    b.rod([s * 0.183, 1.246, -0.65], [s * 0.167, 1.244, -0.691], 0.006, steel);
    b.bend(
      [
        [s * 0.181, 1.246, -0.65],
        [s * 0.201, 1.223, -0.656],
        [s * 0.27, 1.192, -0.615],
        [s * 0.289, 1.198, -0.615],
      ],
      0.006,
      alloy,
    );
    b.dome([s * 0.289, 1.198, -0.615], 0.008, 0.008, 0.008, alloy);
    b.bend(
      [
        [s * 0.17, 1.244, -0.68],
        [s * 0.122, 1.209, -0.75],
        [-s * 0.107, 1.019, -0.725],
        [-s * 0.117, 1.035, -0.571],
        [-s * 0.013, 1.14, -0.45],
      ],
      0.0033,
      black,
    );
  }
  // Bell and sprung thumb striker, mounted inside the left brake clamp.
  b.rod([-0.131, 1.256, -0.624], [-0.131, 1.293, -0.624], 0.009, black);
  b.rod([-0.131, 1.277, -0.624], [-0.131, 1.287, -0.624], 0.023, black, 0.03);
  b.rod([-0.131, 1.287, -0.624], [-0.131, 1.291, -0.624], 0.031, alloy);
  b.add(
    new T.SphereGeometry(1, small ? 16 : 24, 8, 0, 2 * pi, 0, pi / 2)
      .scale(0.03, 0.021, 0.03)
      .translate(-0.131, 1.291, -0.624),
    brass,
  );
  b.rod([-0.131, 1.309, -0.624], [-0.131, 1.316, -0.624], 0.006, steel);
  b.rod([-0.139, 1.276, -0.613], [-0.156, 1.274, -0.576], 0.004, black);
  b.dome([-0.156, 1.274, -0.576], 0.013, 0.005, 0.009, black);
}

function suspension(b: Parts) {
  for (const s of [-1, 1]) {
    b.rod([s * 0.045, radius, -front], [s * 0.034, 0.742, -0.568], 0.01, enamel, 0.017);
  }
  b.rod([-0.037, 0.735, -0.57], [0.037, 0.735, -0.57], 0.021, enamel);
  b.rod([0, 0.726, -0.57], [0, 0.776, -0.558], 0.021, black);
}

function frame(b: Parts) {
  b.rod([0, 0.756, -0.564], [0, 0.806, -0.549], 0.026, enamel);
  b.rod([0, 0.802, -0.55], [0, 0.819, -0.545], 0.027, alloy);
  b.bend(
    [
      [0, 0.782, -0.556],
      [0, 0.595, -0.318],
      [0, 0.379, -0.125],
      [0, 0.298, 0],
    ],
    0.027,
    enamel,
  );
  b.rod([0, 0.294, 0], [0, 0.786, 0.116], 0.021, enamel);
  b.rod([0, 0.766, 0.111], [0, 0.899, 0.145], 0.015, steel);
  b.dome([0, 0.907, 0.128], 0.087, 0.04, 0.133, black);
  b.rod([0.055, 0.392, 0], [0.055, 0.373, rear], 0.006, steel);
  b.rod([0.055, 0.205, 0], [0.055, 0.303, rear], 0.005, steel);
  b.rod([0.047, radius, rear], [0.061, radius, rear], 0.037, black);
  for (const s of [-1, 1]) {
    b.rod([s * 0.052, radius, rear], [s * 0.027, 0.299, 0], 0.011, enamel);
    b.rod([s * 0.052, radius, rear], [s * 0.013, 0.758, 0.11], 0.009, enamel);
  }
}

function wheel(b: Parts, small: boolean) {
  const count = small ? 36 : 56;
  const hoop = (r: number, width: number, c: number) =>
    b.add(new T.TorusGeometry(r, width, small ? 6 : 10, count).rotateY(pi / 2), c);
  hoop(radius - 0.021, 0.021, black);
  hoop(radius - 0.036, 0.012, steel);
  b.rod([-0.054, 0, 0], [0.054, 0, 0], 0.021, alloy);
  const spokes = small ? 16 : 24;
  for (let i = 0; i < spokes; i++) {
    const a = (2 * pi * i) / spokes;
    b.rod(
      [i % 2 === 0 ? 0.03 : -0.03, 0, 0],
      [0, 0.3 * Math.cos(a), 0.3 * Math.sin(a)],
      0.0012,
      steel,
      0.0012,
      4,
    );
  }
  b.rod([0, 0.254, 0], [0, 0.294, 0], 0.005, black);
}

// A tyre climbs a riser before the axle crosses it. Evaluate the lower
// semicircle, refining each upward step to locate the lip under the rubber.
function axleHeight(x: number, z: number, s: number, c: number, feet: number) {
  const floor = (d: number) => support(x - s * d, z - c * d);
  const center = floor(0);
  let y = center + radius;
  for (let sign = -1; sign <= 1; sign += 2) {
    let last = center;
    for (let k = 1; k <= 6; k++) {
      let d = (radius * k) / 6;
      const h = floor(d * sign);
      if (h > center) y = Math.max(y, h + Math.sqrt(Math.max(0, radius * radius - d * d)));
      if (h - last > 0.012) {
        let a = d - radius / 6;
        for (let j = 0; j < 10; j++) {
          const mid = (a + d) * 0.5;
          if (floor(mid * sign) > (h + last) * 0.5) d = mid;
          else a = mid;
        }
        y = Math.max(y, floor(d * sign) + Math.sqrt(Math.max(0, radius * radius - d * d)));
      }
      last = h;
    }
  }
  // Ignore ground beyond the guard rails on elevated paths.
  return Math.abs(y - radius - feet) > 0.8 ? feet + radius : y;
}

// At a close stop, let the rider lean over the bars without changing
// the camera, collision radius or turn controls. The grip envelope is
// 36 cm wide on each side, inside the rider's 46 cm clearance.
function leanOverBars(eye: Eye, rider: Rider, s: number, c: number) {
  const { nav } = rider;
  if (!nav) return 0;
  const room = (d: number) =>
    nav.clear(eye.x - s * d, eye.z - c * d, rider.feet + 0.71, 0.36, 0.78);
  let near = 0.1,
    far = 0.82;
  if (room(far)) return 0;
  for (let i = 0; i < 10; i++) {
    const mid = (near + far) * 0.5;
    if (room(mid)) near = mid;
    else far = mid;
  }
  return 0.36 * ((0.82 - near) / 0.72) ** 2;
}

export function bicycle(material: T.Material, small: boolean) {
  const group = new T.Group(),
    steer = new T.Group(),
    fork = new T.Group();
  group.name = "City bicycle";
  group.visible = false;
  steer.position.copy(pivot);
  fork.position.copy(pivot).negate();
  steer.add(fork);
  group.add(steer);
  const fixed = batch(material, small),
    bars = batch(material, small),
    rim = batch(material, small),
    drive = batch(material, small);
  frame(fixed);
  handlebar(bars, small);
  wheel(rim, small);
  const axle = batch(material, small),
    post = batch(material, small);
  suspension(axle);
  post.rod([0, 0, 0], [0, 1, 0], 0.024, black, 0.016);
  const stem = post.mesh("Steerer"),
    controls = bars.mesh("Handlebars");
  const delta = new T.Vector3();
  stem.position.copy(pivot);
  group.add(fixed.mesh("Step-through frame"));
  fork.add(axle.mesh("Fork"), controls, stem);
  const tyre = rim.mesh("Front wheel"),
    back = tyre.clone();
  back.name = "Rear wheel";
  tyre.position.set(0, radius, -front);
  back.position.set(0, radius, rear);
  fork.add(tyre);
  group.add(back);
  drive.rod([-0.083, 0, 0], [0.083, 0, 0], 0.019, steel);
  drive.rod([0.049, 0, 0], [0.061, 0, 0], 0.094, black);
  const pedals: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    drive.rod([s * 0.073, 0, 0], [s * 0.088, 0, -s * 0.166], 0.015, alloy, 0.011);
    const b = batch(material, small);
    b.add(new T.BoxGeometry(0.099, 0.024, 0.08), black);
    b.add(new T.BoxGeometry(0.079, 0.012, 0.083), brass);
    const pedal = b.mesh("Pedal");
    pedal.position.set(s * 0.136, 0, -s * 0.166);
    pedals.push(pedal);
  }
  const cranks = drive.mesh("Crankset");
  cranks.position.y = 0.298;
  cranks.add(...pedals);
  group.add(cranks);
  let previous = -Infinity,
    x = 0,
    z = 0,
    moved = 0,
    yaw = 0,
    angle = 0,
    roll = 0,
    slope = 0,
    offset = 0;
  function update(eye: Eye, rider: Rider, now: number) {
    const c = Math.cos(eye.yaw),
      s = Math.sin(eye.yaw);
    const dt = now - previous,
      d = rider.moved - moved;
    const reset =
      dt <= 0 ||
      dt > 0.28 ||
      d < 0 ||
      d > dt * 17 + 0.2 ||
      Math.hypot(eye.x - x, eye.z - z) > d + 0.01;
    const forward = (x - eye.x) * s + (z - eye.z) * c;
    const margin = leanOverBars(eye, rider, s, c);
    const before = offset;
    offset = reset ? margin : Math.max(margin, offset * Math.exp(-12 * dt));
    const ax = eye.x + offset * s,
      az = eye.z + offset * c;
    // The projected wheelbase shortens with grade. Bisect its horizontal
    // span to keep both hubs on the same rigid frame, even at a stair lip.
    let low = 0,
      rise = 0,
      span = 1,
      min = 0.78,
      max = 1;
    for (let i = 0; i < 11; i++) {
      low = axleHeight(ax + rear * span * s, az + rear * span * c, s, c, rider.feet);
      const high = axleHeight(ax - front * span * s, az - front * span * c, s, c, rider.feet);
      rise = clamp((high - low) / wheelbase, -0.62, 0.62);
      const next = Math.sqrt(1 - rise * rise);
      if (Math.abs(next - span) < 0.0001) break;
      if (next < span) max = span;
      else min = span;
      span = (min + max) / 2;
    }
    const grade = Math.asin(rise);
    if (reset) {
      angle = roll = 0;
      slope = grade;
    } else {
      slope += (grade - slope) * (1 - Math.exp(-16 * dt));
      const rate = Math.atan2(Math.sin(eye.yaw - yaw), Math.cos(eye.yaw - yaw)) / dt;
      const turn = clamp(Math.atan2(wheelbase * rate, Math.max(3, rider.speed)), -0.31, 0.31);
      angle += (turn - angle) * (1 - Math.exp(-13 * dt));
      // Lateral movement slides the bike. Only forward motion drives the
      // cranks, and the freewheel lets the wheels turn faster when coasting.
      const travel = (forward + before - offset) / Math.cos(grade);
      tyre.rotation.x -= travel / radius;
      back.rotation.x = tyre.rotation.x;
      const pedalling = Math.max(0, Math.min(forward / Math.cos(grade), travel));
      cranks.rotation.x -= Math.min(pedalling / (radius * 2.62), dt * 9.5);
      for (const p of pedals) p.rotation.x = -cranks.rotation.x;
      const lean = clamp(Math.atan2(rider.speed * rate, 9.81), -0.087, 0.087);
      const sway = 0.008 * Math.sin(cranks.rotation.x) * Math.min(1, rider.speed / 3);
      roll += ((rider.steady ? 0 : lean + sway) - roll) * (1 - Math.exp(-8 * dt));
    }
    steer.quaternion.setFromAxisAngle(steeringAxis, angle);
    // Pitch and bank about the axles, keeping their centres above the
    // contact samples. The steering axis passes through the front hub.
    group.rotation.set(grade, eye.yaw, roll, "YXZ");
    const cc = Math.cos(grade),
      ss = rise;
    const contact = low + ss * rear - radius * Math.cos(roll) * cc;
    const along = radius * Math.cos(roll) * ss,
      side = radius * Math.sin(roll);
    group.position.set(ax - along * s + side * c, contact, az - along * c - side * s);
    // The rider leans forward on a climb. Transform this sprung grip
    // position into frame space and fit the telescoping stem to its cap.
    const head = Math.max(1.51, eye.y - rider.feet - rider.speed * 0.07);
    const dy = eye.y - head + 1.222 + 0.38 * slope - contact + 0.335 * offset;
    const dz = -0.635 + 0.46 * slope + along;
    const shift = clamp(cc * dy + ss * dz - 1.222, -0.305, 0.195);
    const push = clamp(-ss * dy + cc * dz + 0.635, -0.29, 0.265);
    controls.position.set(0, shift, push);
    delta.set(0, 1.15 + shift, -0.448 + push).sub(pivot);
    stem.scale.y = delta.length();
    stem.quaternion.setFromUnitVectors(axis, delta.normalize());
    group.visible = true;
    x = eye.x;
    z = eye.z;
    moved = rider.moved;
    yaw = eye.yaw;
    previous = now;
  }
  return { group, update };
}
