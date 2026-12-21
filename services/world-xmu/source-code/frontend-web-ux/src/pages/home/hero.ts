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
  const effects = flightKit(root);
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
  const plumes = ["Jet_L", "Jet_R"].map((n) => jet(hero.getObjectByName(n)!));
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
    effects(g, t, dt);
    const wings = g.biking;
    const pose =
      g.falling && !wings
        ? "Drop"
        : g.boating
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
    shadow.visible = !(g.flying || g.boating || wings || g.firstPerson);
    bike.visible = wings;
    boat.visible = g.boating;
    if (wings) ride(t, g.speed, g.flying && !g.falling, g.boosted);
    if (boat.visible) skim(g.speed, t);
    for (const [i, tail] of plumes.entries()) {
      tail.visible = g.flying && !g.falling && !wings;
      tail.scale.y = (0.47 + g.speed * 0.041) * (1 + 0.092 * Math.sin(t * 34 + i * 1.52));
    }
    root.position.set(
      g.player.x,
      g.height +
        (g.boating
          ? 0.17 + 0.006 * waves
          : g.flying
            ? 0.05 * waves
            : g.underground
              ? 0.016
              : 0.022),
      g.player.z,
    );
    root.rotation.y = -g.player.yaw;
  };
}
