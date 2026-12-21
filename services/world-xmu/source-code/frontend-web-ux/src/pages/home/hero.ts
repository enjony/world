import { cockpit } from "./cockpit";
import { flightKit } from "./flight-kit";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Game } from "./game";
import { contact } from "./details";
import { moto } from "./moto";
import { surf } from "./surf";

const sets: Record<string, number>[] = [
  {},
  {
    Leg: 0x292845,
    Orange: 0x33cddb,
    Tangerine: 0x93f2f5,
    Snow: 0x3d4276,
    Indigo: 0x273044,
    Navy: 0x111831,
    Red: 0x6a77be,
  },
  {
    Leg: 0x211d29,
    Orange: 0xe93d27,
    Navy: 0x532a37,
    Indigo: 0x271a2c,
    Snow: 0xffad3b,
    Tangerine: 0xffdb72,
    Red: 0x4f2645,
  },
];

// Aim both arms in the chest's local frame, preserving the original bone roll.
// The avatar faces +Z before the game's half turn, so its left arm is at +X.
function harness(hero: T.Group, root: T.Group) {
  const up = new T.Vector3(0, 1, 0);
  const aim = (rest: T.Quaternion, target: T.Vector3) =>
    new T.Quaternion()
      .setFromUnitVectors(up.clone().applyQuaternion(rest).normalize(), target.normalize())
      .multiply(rest);
  const straps = ["L", "R"].map((side, i) => {
    const sign = i ? -1 : 1;
    const upper = hero.getObjectByName("UpperArm_" + side)!;
    const lower = hero.getObjectByName("Forearm_" + side)!;
    const hand = hero.getObjectByName("Hand_" + side)!;
    const top = aim(upper.quaternion, new T.Vector3(sign * 0.235, 0.084, 0.12));
    const bottom = aim(
      lower.quaternion,
      new T.Vector3(-sign * 0.08, 0.193, 0.082).applyQuaternion(top.clone().invert()),
    );
    const leg = ["Thigh_", "Shin_", "Boot_"].map((name) => {
      const bone = hero.getObjectByName(name + side)!;
      return { bone, rest: bone.quaternion.clone() };
    });
    return {
      upper,
      lower,
      hand,
      top,
      bottom,
      leg,
      shoulder: new T.Vector3(),
      grip: new T.Vector3(),
    };
  });
  const inverse = new T.Matrix4(),
    xAxis = new T.Vector3(1, 0, 0);
  const bend = new T.Quaternion();
  // AnimationMixer only writes tracks whose sampled value changed. Remove last
  // frame's procedural offsets before it evaluates constant elbow and leg tracks.
  const joints = straps
    .flatMap((s) => [s.upper, s.lower, ...s.leg.map((j) => j.bone)])
    .map((bone) => ({ bone, base: bone.quaternion.clone() }));
  let adjusted = false;
  function reset() {
    if (!adjusted) return;
    for (const { bone, base } of joints) bone.quaternion.copy(base);
    adjusted = false;
  }
  let lean = 0;
  function pose(g: Game, dt: number) {
    const q = g.canopy;
    lean = T.MathUtils.damp(lean, g.flying ? Math.min(0.18, g.speed * 0.006) : 0, 4.5, dt);
    hero.rotation.x = lean * q;
    hero.position.z = 1.3 * Math.sin(hero.rotation.x);
    const compress = !g.flying && q ? Math.sin(q * Math.PI) * 0.38 : 0;
    hero.position.y = -0.83 * (1 - Math.cos(compress));
    if (!q) return;
    for (const { bone, base } of joints) base.copy(bone.quaternion);
    adjusted = true;
    const hold = T.MathUtils.smoothstep(q, 0.08, 0.84);
    const feet =
      g.groundedLaunch || !g.flying ? 1 : 1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 2.2);
    for (const s of straps) {
      s.upper.quaternion.slerp(s.top, hold);
      s.lower.quaternion.slerp(s.bottom, hold);
      if (feet > 0) {
        for (const [i, joint] of s.leg.entries()) {
          bend.setFromAxisAngle(xAxis, compress * (i === 1 ? 2 : -1));
          joint.bone.quaternion.slerp(joint.rest, feet).premultiply(bend);
        }
      }
    }
    // Read both endpoints after the animation mixer and the arm adjustments.
    hero.updateWorldMatrix(true, true);
    inverse.copy(root.matrixWorld).invert();
    for (const s of straps) {
      s.shoulder.setFromMatrixPosition(s.upper.matrixWorld).applyMatrix4(inverse);
      s.shoulder.z += 0.055;
      s.grip.set(0, 0.055, 0).applyMatrix4(s.hand.matrixWorld).applyMatrix4(inverse);
    }
  }
  return { straps, pose, reset };
}

function on(parent: T.Group) {
  const child = new T.Group();
  parent.add(child);
  return child;
}
// Use only the arm triangles in the cockpit. Keeping the same skeleton
// and skin weights lets the wrists follow the handlebar through a transition.
function armView(mesh: T.SkinnedMesh) {
  const geometry = mesh.geometry;
  const index = geometry.index!;
  const skin = geometry.getAttribute("skinIndex");
  const mask = mesh.skeleton.bones.map((b) => /^(Forearm|Hand)_/.test(b.name));
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (mask[skin.getX(a)] && mask[skin.getX(b)] && mask[skin.getX(c)]) keep.push(a, b, c);
  }
  const arms = new T.Uint16BufferAttribute(keep, 1);
  return (seated: boolean) => {
    mesh.visible = !seated || !!arms.count;
    geometry.setIndex(seated ? arms : index);
  };
}
export async function protagonist(scene: T.Scene) {
  const asset = await new GLTFLoader().loadAsync("/assets/hero.glb");
  const root = new T.Group();
  scene.add(root);
  const hero = asset.scene;
  hero.rotation.y = Math.PI;
  root.add(hero);
  const bike = on(root),
    boat = on(root),
    shadow = on(root);
  const instruments = cockpit(bike),
    armViews: ReturnType<typeof armView>[] = [];
  const rig = harness(hero, root);
  const effects = flightKit(root, rig.straps);
  const ride = moto(bike),
    skim = surf(boat);
  contact(shadow, 1.23, 0.92);
  const cloth = new Map<T.MeshStandardMaterial, T.Color>();
  hero.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      const mat = o.material as T.MeshStandardMaterial;
      armViews.push(armView(o));
      cloth.set(mat, mat.color.clone());
    }
  });
  const mixer = new T.AnimationMixer(hero);
  const clips = new Map(asset.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ["Bike", "Surf", "Run", "Hover", "Idle", "Glide", "Drop"])
    if (!clips.has(name)) throw Error("Missing character action " + name);
  let cockpitVisible = false;
  let current: T.AnimationAction | undefined;
  let old = -1,
    prev = 0;
  const world = document.querySelector("canvas#world") as HTMLCanvasElement;
  world.dataset.hero = "Lanyu";
  return (g: Game, t: number, photo: boolean) => {
    const dt = Math.min(0.12, t - prev);
    prev = t;
    root.visible = !photo && !g.driving && !g.tram.active;
    if (!root.visible) return;
    const wings = g.biking;
    const pose =
      g.falling && !wings
        ? "Drop"
        : g.boating
          ? "Surf"
          : wings
            ? "Bike"
            : g.flying
              ? "Hover"
              : g.stride && g.speed > 0.1
                ? "Run"
                : "Idle";
    const action = clips.get(pose)!;
    if (current !== action) {
      current?.fadeOut(0.18);
      action
        .reset()
        .fadeIn(current ? 0.18 : 0)
        .play();
      current = action;
      world.dataset.pose = pose;
    }
    action.timeScale = pose === "Run" ? 0 : pose === "Idle" ? 0.35 : 0.79;
    if (pose === "Run") action.time = (g.stride / (Math.PI * 2)) % 1;
    rig.reset();
    mixer.update(dt);
    if (g.outfit !== old) {
      old = g.outfit;
      for (const [m, original] of cloth) {
        const tone = sets[old]?.[m.name];
        if (tone) m.color.setHex(tone);
        else m.color.copy(original);
      }
    }
    const waves = Math.sin(2 * t);
    const seatedView =
      g.firstPerson && (wings || g.boating) && Math.cos(g.player.yaw - g.view) > 0.22;
    hero.visible = !g.firstPerson || seatedView;
    if (seatedView !== cockpitVisible) {
      for (const update of armViews) update(seatedView);
      cockpitVisible = seatedView;
    }
    instruments(g);
    shadow.visible = !((g.flying && !g.groundedLaunch) || g.boating || wings || g.firstPerson);
    bike.visible = wings;
    boat.visible = g.boating;
    if (wings) ride(t, g.speed, g.flying && !g.falling, g.boosted);
    if (boat.visible) skim(g.speed, t);
    root.position.set(
      g.player.x,
      g.height +
        (g.boating
          ? 0.17 + 0.006 * waves
          : g.flying
            ? g.groundedLaunch
              ? 0.022
              : 0.04 * waves * Math.min(1, g.touchdownClearance)
            : g.underground
              ? 0.016
              : 0.022),
      g.player.z,
    );
    root.rotation.y = -g.player.yaw;
    rig.pose(g, dt);
    effects(g, t, dt);
    const phase =
      g.biking || !g.canopy
        ? "closed"
        : !g.flying
          ? "packing"
          : g.falling
            ? "landing"
            : g.canopy < 1
              ? "opening"
              : "open";
    if (world.dataset.canopy !== phase) world.dataset.canopy = phase;
  };
}
