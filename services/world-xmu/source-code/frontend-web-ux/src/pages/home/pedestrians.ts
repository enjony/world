import * as T from "three";
import { terrainHeight, tunnelFloor } from "./relief";
import { Crowd, floorAt, type Walker } from "./crowd";
import { gait, skeleton } from "./pedestrian-gait";
import { pedestrianShapes } from "./pedestrian-shapes";
import type { Game } from "./game";

// Base cloth, trousers and bag are independent of the order in a render
// batch. These are the same pigments used by the simpler silhouettes.
const colors = (...values: number[]) => values.map((hex) => new T.Color(hex));
const tops = colors(
  0xf7f4df,
  0xa6343b,
  0x3a6974,
  0xecd09a,
  0x8ebac1,
  0x283756,
  0xd78e86,
  0x629376,
  0xdee4f1,
  0x535283,
  0xb85732,
  0xe9be54,
  0xb7d0b0,
);
const jeans = colors(0x3c5369, 0x252736, 0x39474e, 0x596e89, 0x755956, 0x374565, 0xa29482);
const tint = colors(0xffeee1, 0xefccb9, 0xfffbf5, 0xe0b598, 0xffe6d1);
const skin = colors(0xf7b385, 0xe8a17a, 0xffc495, 0xda916b, 0xf9ae85);
const bags = colors(0x394359, 0x994925);
const ink = new T.Color(0x241e24),
  white = new T.Color(0xffffff);
const trainers = colors(0xffffff, 0xbecbda, 0x556378, 0xf3e7dc, 0xe0e2d8, 0x603f42);

export function pedestrians(scene: T.Scene, game: Game, mobile = false) {
  const crowd = (game.crowd = new Crowd());
  // The district may stream in after the gate. Reserve room for the
  // eight counter staff without resizing the street batches on arrival.
  const count = crowd.people.length + 8;
  const shapes = pedestrianShapes();
  const root = new T.Group();
  root.name = "Pedestrians";
  scene.add(root);
  const cloth = new T.MeshLambertMaterial({ vertexColors: true });
  const basic = new T.MeshLambertMaterial();
  const batches: T.InstancedMesh[] = [];
  function batch(
    label: string,
    geometry: T.BufferGeometry,
    instances = 1,
    material: T.Material = cloth,
    shadow = true,
  ) {
    const mesh = new T.InstancedMesh(geometry, material, instances * count);
    mesh.name = label;
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.setColorAt(0, white);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const waist = batch("Waists", shapes.waist);
  const shirt = batch("Shirts", shapes.tee);
  const head = shapes.heads.map((shape, i) => batch("Face " + i, shape));
  const bag = shapes.packs.map((shape, i) => batch("Bag " + i, shape));
  const sleeve = batch("Sleeves", shapes.sleeve, 2);
  const arm = batch("Hands", shapes.arm, 2);
  const thigh = batch("Thighs", shapes.thigh, 2);
  const calf = batch("Calves", shapes.calf, 2);
  const hood = batch("Hoods", shapes.hood);
  const cuff = batch("Cuffs", shapes.cuff, 2);
  const shin = batch("Socks", shapes.shin, 2);
  const shoe = batch("Trainers", shapes.shoe, 2);
  const mid = batch("Street", new T.SphereGeometry(0.59, 6, 4), 16, basic);
  const far = batch("Distance", new T.BoxGeometry(), 16, basic, false);
  // Contact remains legible in the tunnel and under canopy shade. Draw
  // two soft vertex-alpha ovals per nearby person in a single pass.
  const disc = new T.CircleGeometry(0.5, 12);
  const shades = new Float32Array(disc.getAttribute("position").count * 4);
  shades[3] = 0.56;
  disc.setAttribute("color", new T.BufferAttribute(shades, 4));
  const shadowMaterial = new T.MeshBasicMaterial({
    color: 0x1a2330,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  const occlusion = batch("Footprints", disc, 2, shadowMaterial, false);
  const range = new Uint8Array(count);
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere();
  bounds.radius = 1.6;
  const pose = skeleton();
  const base = new T.Matrix4(),
    chest = new T.Matrix4(),
    joint = new T.Matrix4();
  const temp = new T.Object3D();
  function matrix(
    parent: T.Matrix4,
    x: number,
    y: number,
    z: number,
    pitch = 0,
    turn = 0,
    tilt = 0,
    w = 1,
    h = 1,
    d = 1,
  ) {
    temp.position.set(x, y, z);
    temp.rotation.set(pitch, turn, tilt, "YXZ");
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    return joint.multiplyMatrices(parent, temp.matrix);
  }
  function put(mesh: T.InstancedMesh, m: T.Matrix4, c: T.Color) {
    mesh.setMatrixAt(mesh.count, m);
    mesh.setColorAt(mesh.count++, c);
  }
  let proxy = mid;
  function shape(
    parent: T.Matrix4,
    color: T.Color,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pitch = 0,
    tilt = 0,
  ) {
    put(proxy, matrix(parent, x, y, z, pitch, 0, tilt, w, h, d), color);
  }
  function segment(
    color: T.Color,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
    angle: number,
    tilt = 0,
  ) {
    const h = length * 0.5;
    shape(
      base,
      color,
      x + h * Math.sin(tilt),
      y - h * Math.cos(angle),
      z - h * Math.sin(angle),
      r,
      length,
      r,
      angle,
      tilt,
    );
  }
  function draw(p: Walker, t: number, ground: number, near: boolean) {
    const { id, scale } = p;
    const shirtColor = tops[(id * 5) % tops.length]!,
      pants = jeans[(id * 17 + 3) % jeans.length]!;
    const tone = (id * 7) % tint.length;
    const style = (id + Math.floor(id / 7)) % 4;
    const beach = p.route.place === "sand";
    const jacket = !beach && (id * 7) % 11 < 4;
    const shorts = beach ? id % 4 !== 0 : id % 6 === 2;
    const pack = (beach && id % 3 !== 0) || id % 5 === 3 ? -1 : id % 3 === 2 ? 1 : 0;
    const footwear = trainers[(id + Math.floor(id / 5)) % trainers.length]!;
    const width = 0.91 + 0.038 * ((id * 13) % 6);
    base
      .makeRotationY(-p.yaw)
      .scale(temp.scale.set(scale * width, scale, scale))
      .setPosition(p.x, ground, p.z);
    gait(pose, p, ground, game);
    const { hip, swing, weight, stride } = pose,
      reaction = p.flinch;
    const breath = Math.sin(t * 2.56 + id) * 0.004;
    const lean = -0.064 * stride + 0.38 * reaction;
    const twist = 0.134 * swing + 0.37 * reaction * p.side;
    const tilt = -weight * 1.3 + 0.18 * p.side * reaction;
    chest.copy(matrix(base, weight, hip + breath, 0, lean, twist, tilt));
    if (near) {
      put(shirt, chest, shirtColor);
      if (jacket) put(hood, chest, shirtColor);
      put(waist, matrix(base, weight * 0.3, hip, 0, 0, -0.07 * swing), pants);
      if (pack !== -1) put(bag[pack]!, chest, white);
      // Local -Z faces forward. A positive world yaw is a negative Y
      // rotation, so the glance must counter both the chest and the yaw.
      const glance = 0.085 * Math.sin(t * 1.9 + id * 3.8) - 0.81 * p.look;
      put(
        head[style]!,
        matrix(
          chest,
          0,
          0.558,
          0,
          -lean * 0.79 + 0.025 * Math.sin(t * 2.9 + id),
          glance - twist * 0.86,
          -tilt * 0.5,
        ),
        tint[tone]!,
      );
    } else {
      shape(chest, shirtColor, 0, 0.22, 0, 0.357, 0.46, 0.245);
      shape(base, pants, 0, hip - 0.049, 0, 0.348, 0.162, 0.2);
      shape(chest, skin[tone]!, 0, 0.614, 0, 0.166, 0.234, 0.179);
      shape(chest, ink, 0, 0.742, 0.014, 0.194, 0.124, 0.218);
      if (pack !== -1)
        shape(
          chest,
          bags[pack]!,
          pack ? -0.19 : 0,
          pack ? 0.026 : 0.201,
          pack ? 0 : 0.169,
          pack ? 0.148 : 0.27,
          pack ? 0.196 : 0.37,
          0.147,
        );
    }
    for (let side = -1; side <= 1; side += 2) {
      const leg = side < 0 ? pose.left : pose.right;
      const shoulder = side * 0.191;
      const x = weight + shoulder * Math.cos(twist) - 0.389 * tilt;
      const y = hip + 0.39 + breath + shoulder * tilt;
      const z = -shoulder * Math.sin(twist) + 0.39 * lean;
      const wave = 0.37 * swing * side;
      const upper = wave - 0.09 + 0.47 * reaction;
      const lower = wave + 0.18 + 0.14 * stride + 1.3 * reaction + 0.21 * p.alert;
      const out = side * (0.115 + 0.47 * reaction);
      const ex = x + 0.28 * Math.sin(out),
        ey = y - 0.28 * Math.cos(upper) * Math.cos(out),
        ez = z - 0.28 * Math.sin(upper) * Math.cos(out);
      if (near) {
        put(sleeve, matrix(base, x, y, z, upper, 0, out), shirtColor);
        const forearm = matrix(base, ex, ey, ez, lower, 0, out * 0.2);
        put(arm, forearm, tint[tone]!);
        if (jacket) put(cuff, forearm, shirtColor);
        put(thigh, matrix(base, leg.x, hip, 0, leg.thigh, 0, 0, 1, leg.length, 1), pants);
        put(
          shorts ? shin : calf,
          matrix(base, leg.x, leg.knee, -leg.bend, leg.shin, 0, 0, 1, leg.length, 1),
          shorts ? tint[tone]! : pants,
        );
        put(shoe, matrix(base, leg.x, leg.height, -leg.foot, leg.roll, -side * 0.047), footwear);
        const fade = 1 - Math.min(0.55, Math.max(0, leg.height - leg.base - 0.076) * 3);
        put(
          occlusion,
          matrix(
            base,
            leg.x,
            leg.base + 0.016 + 0.054 * leg.slope,
            -leg.foot - 0.054,
            leg.slope - Math.PI / 2,
            0,
            0,
            0.354 * fade,
            0.485 * fade,
            1,
          ),
          white,
        );
      } else {
        segment(shirtColor, x, y, z, 0.132, 0.275, upper, out);
        segment(
          jacket ? shirtColor : skin[tone]!,
          ex,
          ey,
          ez,
          jacket ? 0.113 : 0.079,
          0.329,
          lower,
          out * 0.2,
        );
        segment(pants, leg.x, hip, 0, 0.16, 0.45, leg.thigh);
        segment(
          shorts ? skin[tone]! : pants,
          leg.x,
          leg.knee,
          -leg.bend,
          shorts ? 0.1 : 0.121,
          0.414,
          leg.shin,
        );
        shape(base, footwear, leg.x, leg.height, -leg.foot - 0.05, 0.106, 0.115, 0.24, leg.roll);
      }
    }
  }
  return (t: number, photo: boolean, camera: T.PerspectiveCamera, height: number) => {
    // Screen-space size with hysteresis. Near kit is shared by all
    // close-ups and covers a narrower range on phones. The farther
    // silhouette uses the exact same ankle, knee, hip and arm poses.
    const pixels = height * camera.projectionMatrix.elements[5]!;
    const close = Math.max(
      mobile ? 9 : 14,
      Math.min(mobile ? 17 : 43, pixels * (mobile ? 0.009 : 0.016)),
    );
    // In portrait the chase camera trails the car by nearly 10 m. Keep
    // faces and hands detailed within 5 m of the driver, also in landscape.
    const driver =
      !photo && !game.flying && (game.driving || game.biking) ? game.subject : undefined;
    const shadow = Math.max(mobile ? 55 : 96, pixels * 0.069);
    const limit = Math.max(mobile ? 260 : 346, pixels * 0.375);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const eye = camera.position;
    for (const mesh of batches) mesh.count = 0;
    for (const p of crowd.people) {
      if (photo && p.route.place === "qunxian") continue;
      const horizontal = (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2;
      if (horizontal > limit * limit) continue;
      // Keep nearby shadow casters just outside the frame. Distant
      // walkers still interact, but do not need offscreen joint matrices.
      if (horizontal > 53 ** 2) {
        bounds.center.set(p.x, p.tunnel ? tunnelFloor + 1 : terrainHeight(p.x, p.z) + 0.87, p.z);
        if (!frustum.intersectsSphere(bounds)) continue;
      }
      const ground = floorAt(p.tunnel, p.x, p.z, game);
      const sq = (eye.x - p.x) ** 2 + (eye.y - ground - 1) ** 2 + (eye.z - p.z) ** 2;
      const prev = range[p.id]!;
      const interacting =
        driver &&
        (p.alert > 0 ||
          p.flinch > 0 ||
          (p.x - driver.x) ** 2 + (p.z - driver.z) ** 2 < (prev === 1 ? 36 : 25));
      const high = interacting ? Math.max(close, 16) : close;
      const near = sq < high * high * (prev === 1 ? 1.21 : 1);
      proxy = sq < shadow * shadow * (prev === 2 ? 1.21 : 1) ? mid : far;
      range[p.id] = near ? 1 : proxy === mid ? 2 : 3;
      draw(p, t, ground, near);
    }
    const staff = game.walks?.attendants;
    if (staff)
      for (let i = 0; i < staff.length; i++) {
        const { x, y, z, angle, cashier } = staff[i]!;
        const radius = mobile ? 21 : 32;
        if ((eye.x - x) ** 2 + (eye.y - y - 1) ** 2 + (eye.z - z) ** 2 > radius ** 2) continue;
        const phase = t * 1.73 + 1.88 * i;
        const dx = game.subject.x - x,
          dz = game.subject.z - z;
        const side = dx * Math.cos(angle) - dz * Math.sin(angle);
        const front = dx * Math.sin(angle) + dz * Math.cos(angle);
        // Look up when approached from the public side of the desk.
        const near =
          front > 0 && Math.abs(side) < front && Math.abs(game.height - y) < 0.6
            ? Math.max(0, 1 - (dx * dx + dz * dz) / 30)
            : 0;
        const turn = near * Math.atan2(side, Math.max(0.8, front)) + 0.07 * Math.sin(phase);
        const hip = 0.94;
        base.makeRotationY(angle + Math.PI).setPosition(x, y, z);
        const top = tops[cashier ? 7 : 8]!,
          pants = jeans[1]!,
          tone = tint[i % tint.length]!;
        chest.copy(matrix(base, 0, hip + 0.004 * Math.sin(phase), 0, -0.053, turn * 0.14));
        put(shirt, chest, top);
        put(waist, matrix(base, 0, hip, 0), pants);
        put(
          head[[1, 3, 0][i % 3]!]!,
          matrix(chest, 0, 0.558, 0, -0.18 * (1 - near) + 0.048 * Math.cos(phase), turn),
          tone,
        );
        for (const s of [-1, 1]) {
          const up = 0.31 + s * 0.073 * Math.cos(phase);
          put(sleeve, matrix(chest, s * 0.191, 0.39, 0, up, 0, s * 0.13), top);
          const lower = 1.65 + 0.14 * Math.sin(phase * 1.7 + s);
          put(
            arm,
            matrix(
              chest,
              s * 0.226,
              0.39 - 0.28 * Math.cos(up),
              -0.28 * Math.sin(up),
              lower,
              s * 0.35,
            ),
            tone,
          );
          put(thigh, matrix(base, s * 0.106, hip, 0, 0.08), pants);
          put(calf, matrix(base, s * 0.106, 0.506, -0.035, -0.08), pants);
          put(shoe, matrix(base, s * 0.106, 0.076, 0, 0, -s * 0.11), ink);
        }
      }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const data of [mesh.instanceMatrix, mesh.instanceColor!]) {
        data.clearUpdateRanges();
        data.addUpdateRange(0, mesh.count * data.itemSize);
        data.needsUpdate = true;
      }
    }
  };
}
