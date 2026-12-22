import { egret, outfits, wearsArmor } from "./outfits";
import { heroFile, MissingTransfer, modelBytes } from "./model-transfer";
import { slopeAlong } from "./relief";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Game } from "./game";
import { chassis } from "./bike-chassis";
import { contact } from "./details";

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
    const flare = g.falling ? 1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 3.2) : 0;
    // As the wing bites, the pilot swings forward under the shoulder straps.
    // Level the feet for the flare and absorb the landing through the knees.
    const catchSwing = g.falling ? 0.12 * Math.sin(q * Math.PI) : 0;
    hero.rotation.x = (lean - 0.065 * flare) * q - catchSwing;
    hero.position.z = 1.3 * Math.sin(hero.rotation.x);
    const compress = !g.flying && q ? Math.sin(q * Math.PI) * 0.42 : 0;
    hero.position.y = -0.83 * (1 - Math.cos(compress));
    if (!q) return;
    for (const { bone, base } of joints) base.copy(bone.quaternion);
    adjusted = true;
    const hold = T.MathUtils.smoothstep(q, 0.08, 0.84);
    const feet = !g.flying ? 1 : 1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 2.2);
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

function jet(socket: T.Object3D) {
  const tail = new T.Group();
  const plume = new T.CylinderGeometry(0.038, 0.003, 1, 14, 5, true);
  plume.translate(0, -0.5, 0);
  const a = plume.getAttribute("position"),
    c = [];
  for (let j = 0; j < a.count; j++) {
    const fade = Math.pow(1 + a.getY(j), 1.35);
    c.push(0.17 * fade, 0.89 * fade, fade);
  }
  plume.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  for (const [size, opacity] of [
    [2.65, 0.26],
    [1.55, 0.61],
    [0.85, 1],
  ] as const) {
    const mesh = new T.Mesh(
      plume,
      new T.MeshBasicMaterial({
        blending: T.AdditiveBlending,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    mesh.scale.set(size, 1 / Math.sqrt(size), size);
    tail.add(mesh);
  }
  socket.add(tail);
  return tail;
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
async function loadSuit(armor: boolean) {
  return new GLTFLoader().parseAsync(await modelBytes(heroFile(armor)), "/assets/");
}

// Both Blender exports share the same bind pose and joint order. Keep the
// original mixer, hand grips, jets and canopy alive during a wardrobe change.
function addSuit(scene: T.Group, armor: boolean, skeleton?: T.Skeleton) {
  const suit = scene.getObjectByName(armor ? "Egret" : "Hero")!;
  const arms: ReturnType<typeof armView>[] = [];
  const cloth = new Map<T.MeshStandardMaterial, T.Color>();
  suit.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    skeleton ??= o.skeleton;
    if (o.skeleton !== skeleton) o.bind(skeleton, o.bindMatrix);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    arms.push(armView(o));
    const mat = o.material as T.MeshStandardMaterial;
    if (!armor) cloth.set(mat, mat.color.clone());
  });
  return { suit, skeleton: skeleton!, arms, cloth };
}

// Unlike the other kits, the core motorcycle is already rideable while
// the dashboard, brakes and surface panels are still in flight.
function motorcycle(scene: T.Scene, root: T.Group, world: HTMLCanvasElement) {
  const group = on(root);
  group.visible = false;
  let roll: ReturnType<typeof chassis>["update"];
  let instruments: ((g: Game) => void) | undefined;
  let job: Promise<void> | undefined;
  function prepare() {
    if (job) return job;
    const frame = chassis(group);
    roll = frame.update;
    scene.userData.lightAddedMeshes?.(group);
    job = import("./moto")
      .then(({ moto }) => {
        instruments = moto(frame);
        scene.userData.lightAddedMeshes?.(group);
      })
      .catch((error) => {
        // The vehicle remains functional, even on a restored ride.
        console.warn("Motorcycle detail unavailable", error);
      });
    return job;
  }
  function update(t: number, g: Game) {
    roll(t, g);
    instruments?.(g);
  }
  function use(needed: boolean) {
    if (needed && !job) void prepare();
    group.visible = needed;
    const state = !needed ? "off" : instruments ? "ready" : "chassis";
    if (world.dataset.motorcycle !== state) world.dataset.motorcycle = state;
    return needed ? update : undefined;
  }
  return { prepare, use };
}

// A walk or drive needs none of these meshes, canvases or animations.
// Mount each set once, including in a restored view. A late response may
// finish after the player has already dismounted or entered a photo.
function equipment<T>(
  scene: T.Scene,
  root: T.Group,
  build: (parent: T.Group) => Promise<T>,
  unavailable: () => void,
) {
  const group = on(root);
  group.visible = false;
  let job: Promise<void> | undefined;
  let update: T | undefined;
  function prepare() {
    return (job ??= build(group).then((run) => {
      scene.userData.lightAddedMeshes?.(group);
      update = run;
    }));
  }
  let failed = false;
  function use(needed: boolean) {
    if (failed) {
      // A delayed failure can arrive after a dismount. Only interrupt a
      // player who still needs the equipment, otherwise allow a fresh try.
      failed = false;
      if (needed) unavailable();
      else job = undefined;
    }
    if (needed && !job)
      void prepare().catch(() => {
        failed = true;
      });
    group.visible = needed && !!update;
    return group.visible ? update : undefined;
  }
  return { prepare, use };
}

export async function protagonist(scene: T.Scene, outfit: number = egret) {
  const preferred = wearsArmor(outfit);
  let armor = preferred;
  let retryAfter = 0;
  function retrySuit(error: unknown) {
    // A retired hash cannot recover until the page receives a fresh catalog.
    retryAfter = error instanceof MissingTransfer ? Infinity : performance.now() + 15000;
  }
  const asset = await loadSuit(preferred).catch((error) => {
    retrySuit(error);
    // Keep playing with the other rig without changing the saved preference.
    armor = !preferred;
    return loadSuit(armor);
  });
  const root = new T.Group();
  scene.add(root);
  const hero = asset.scene;
  hero.rotation.y = Math.PI;
  root.add(hero);
  const shadow = on(root);
  const world = document.querySelector("canvas#world") as HTMLCanvasElement;
  const unavailable = () => world.dispatchEvent(new Event("equipmenterror"));
  const rig = harness(hero, root);
  const bike = motorcycle(scene, root, world);
  const boat = equipment(
    scene,
    root,
    async (group) => {
      const { surf } = await import("./surf");
      return surf(group);
    },
    unavailable,
  );
  const flight = equipment(
    scene,
    root,
    async (group) => {
      const { flightKit } = await import("./flight-kit");
      return flightKit(group, rig.straps);
    },
    unavailable,
  );
  async function prepare(
    game: Pick<Game, "biking" | "boating" | "flying">,
    mode: "resume" | "trial",
  ) {
    // A restored motorcycle can roll before the dashboard arrives. Prepare
    // the entire kit for a timed start, including a first-person cockpit.
    const ride = game.biking && bike.prepare();
    await Promise.all([
      mode === "trial" && ride,
      game.boating && boat.prepare(),
      game.flying && flight.prepare(),
    ]);
  }
  contact(shadow, 1.23, 0.92);
  let active = addSuit(hero, armor);
  const suits = new Map([[armor, active]]);
  let loading = false;
  if (armor !== preferred) world.dataset.outfit = outfits[armor ? egret : 0];
  // Only download the other mesh on demand. Never replace an active rig
  // from a late request if the user cycled back while it was loading.
  function requestSuit(next: boolean) {
    if (loading || performance.now() < retryAfter) return;
    loading = true;
    void loadSuit(next)
      .then(({ scene: model }) => {
        const part = addSuit(model, next, active.skeleton);
        part.suit.visible = false;
        scene.userData.lightAddedMeshes?.(part.suit);
        active.suit.parent!.add(part.suit);
        suits.set(next, part);
      })
      .catch(retrySuit)
      .finally(() => {
        loading = false;
      });
  }
  const plumes = ["Jet_L", "Jet_R"].map((name) => jet(hero.getObjectByName(name)!));
  const mixer = new T.AnimationMixer(hero);
  const clips = new Map(asset.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ["Bike", "Surf", "Run", "Hover", "Idle", "Glide", "Drop"])
    if (!clips.has(name)) throw Error("Missing character action " + name);
  let cockpitVisible = false;
  let current: T.AnimationAction | undefined;
  let old = -1,
    prev = 0;
  world.dataset.hero = "Lanyu";
  let showEffects = false;
  function update(g: Game, t: number, photo: boolean) {
    const dt = Math.min(0.12, t - prev);
    prev = t;
    root.visible = !photo && !g.driving && g.passengerY === undefined;
    if (!root.visible) {
      bike.use(false);
      if (!photo && world.dataset.canopy !== "closed") world.dataset.canopy = "closed";
      return;
    }
    const ride = bike.use(g.biking);
    const skim = boat.use(g.boating);
    const wings = !!ride;
    // Keep ticking after touchdown so the canopy packs and the boost fades.
    showEffects ||= g.flying || !!g.canopy || (g.boosted && (g.biking || g.boating));
    const effects = flight.use(showEffects);
    const pose = g.falling
      ? "Drop"
      : skim
        ? "Surf"
        : wings
          ? "Bike"
          : g.flying
            ? g.speed > 3
              ? "Glide"
              : "Hover"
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
    let changed = false;
    if (g.outfit !== old) {
      const next = wearsArmor(g.outfit);
      const part = suits.get(next);
      if (!part) requestSuit(next);
      else {
        changed = true;
        active.suit.visible = false;
        active = part;
        active.suit.visible = true;
        old = g.outfit;
        for (const [m, original] of active.cloth) {
          const tone = sets[old]?.[m.name];
          if (tone) m.color.setHex(tone);
          else m.color.copy(original);
        }
        world.dataset.outfit = outfits[old]!;
      }
    }
    const waves = Math.sin(2 * t);
    const seatedView =
      g.firstPerson && (wings || g.boating) && Math.cos(g.player.yaw - g.view) > 0.22;
    hero.visible = !g.firstPerson || seatedView;
    if (changed || seatedView !== cockpitVisible) {
      for (const update of active.arms) update(seatedView);
      cockpitVisible = seatedView;
    }
    shadow.visible = !(g.flying || g.boating || wings || g.firstPerson);
    for (const [i, tail] of plumes.entries()) {
      tail.visible = g.flying && !g.falling && !wings && !g.firstPerson;
      tail.scale.y = (0.52 + g.speed * 0.034) * (1 + 0.085 * Math.sin(t * 34 + i * 1.52));
    }
    ride?.(t, g);
    skim?.(g.speed, t);
    root.position.set(
      g.player.x,
      g.height +
        (g.boating
          ? 0.17 + 0.006 * waves
          : g.flying
            ? 0.022 + 0.04 * waves * Math.min(1, g.touchdownClearance)
            : g.underground
              ? 0.016
              : 0.022),
      g.player.z,
    );
    // Rotate the whole assembly about the rider's hips. Keep the optical
    // axis level in the cockpit and the lines attached throughout the flare.
    const tilt = g.flightTilt * (seatedView ? 0.35 : 1);
    const { x, z, yaw } = g.player;
    const ridingSlope = wings && !g.flying && !g.underground && !g.onRoof;
    const pitch = ridingSlope ? Math.atan(slopeAlong(x, z, yaw)) : 0;
    const bank = -0.26 * g.glideRight;
    const roll = ridingSlope ? Math.atan(slopeAlong(x, z, yaw + Math.PI / 2)) : bank;
    root.rotation.set(tilt + pitch, -yaw, roll, "YXZ");
    const shift = 0.96 * Math.sin(tilt) * Math.cos(bank);
    const side = 0.96 * Math.sin(bank);
    root.position.x += Math.sin(yaw) * shift + Math.cos(yaw) * side;
    root.position.z += -Math.cos(yaw) * shift + Math.sin(yaw) * side;
    root.position.y += 0.96 * (1 - Math.cos(tilt) * Math.cos(bank));
    rig.pose(g, dt);
    effects?.(g, t, dt);
    const phase = !g.canopy
      ? "closed"
      : !g.falling
        ? "packing"
        : g.canopy < 1
          ? "opening"
          : "landing";
    if (world.dataset.canopy !== phase) world.dataset.canopy = phase;
  }
  return Object.assign(update, { prepare });
}
