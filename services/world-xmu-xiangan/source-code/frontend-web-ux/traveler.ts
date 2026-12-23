import * as T from "three";
import type { Journey } from "@libraries/xmu-traveler/journey";
import { nearPath } from "./footpaths";
import { modelBytes } from "./resources";
import { storage, persist, toast } from "./ui";
import type { Action, World } from "./campus";
import { getSaved } from "./places";
import type { Motion, setupPlay } from "./play";

type Model = Awaited<ReturnType<typeof import("@libraries/xmu-traveler/player").playerModel>>;
type Bicycle = ReturnType<typeof import("@libraries/xmu-traveler/bicycle").bicycle>;
type Cart = ReturnType<typeof import("./cart").campusCart>;
type Room = ReturnType<typeof import("./foyer").readingRoom>;
type Suit = "egret" | "lanyu";
type View = "first" | "third";
async function loadPlayer(id: Suit) {
  const [module, bytes] = await Promise.all([
    import("@libraries/xmu-traveler/player"),
    modelBytes(id === "egret" ? "egret.glb" : "lanyu.glb"),
  ]);
  return module.playerModel(bytes);
}

// Load only the necessary body for the first playable frame. A first-person
// save or a driver does not need a walking rig, even on a fast connection.
export async function openingActor(action: Action) {
  const query = new URLSearchParams(location.search).get("view");
  const view: View =
    query === "first" || query === "third"
      ? query
      : storage<View>("view", "third", (v) => v === "first" || v === "third");
  const suit = storage<Suit>("suit", "egret", (v) => v === "lanyu" || v === "egret");
  const mode = action === "resume" || action === "guide" ? getSaved()?.mode : undefined;
  if (view === "first" || mode === "car" || action === "shuttle") return { view, suit };
  try {
    return { view, suit, player: await loadPlayer(suit) };
  } catch {
    return { view: "first" as const, suit, fallback: true };
  }
}
export function traveler(
  world: World,
  control: ReturnType<typeof setupPlay>,
  opening: Awaited<ReturnType<typeof openingActor>>,
) {
  const { scene, camera } = world;
  const models = new Map<Suit, Model>(),
    loading = new Set<string>();
  let crowd: ReturnType<typeof import("./visitors").visitors> | undefined;
  let bike: Bicycle | undefined, cart: Cart | undefined, room: Room | undefined;
  let { view, suit } = opening;
  if (opening.player) attach(suit, opening.player);
  if (opening.fallback) toast("人物资源暂时不可用，已转到第一视角");
  let active = false,
    travelled = 0,
    spin = 0,
    distance = Infinity,
    clock = 0;
  const v = new T.Vector3(),
    pivot = new T.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const motion: Journey = {
    eye: { x: 0, z: 0, yaw: 0 },
    mode: "walk",
    feet: 0,
    altitude: 0,
    heading: 0,
    inAir: false,
    speed: 0,
    travelled: 0,
    bikeSteer: 0,
    wheelAngle: 0,
    crankAngle: 0,
  };
  function load(id: string, job: () => Promise<void>) {
    if (loading.has(id)) return;
    loading.add(id);
    job()
      .then(() => {
        if (active) control.redraw();
      })
      .catch(() => {
        if (id === suit) {
          loading.delete(id);
          view = "first";
          toast("人物资源暂时不可用，已转到第一视角");
        } else toast("近景资源加载失败，请重试");
        control.redraw();
      });
  }
  function attach(id: Suit, player: Model) {
    player.root.name = id === "egret" ? "白鹭" : "蓝羽";
    player.root.visible = false;
    models.set(id, player);
    scene.add(player.root);
  }
  function requestModel(id: Suit) {
    load(id, async () => attach(id, await loadPlayer(id)));
  }
  function hide() {
    for (const player of models.values()) player.root.visible = false;
    if (bike) bike.root.visible = false;
    if (cart) cart.root.visible = false;
    crowd?.hide();
    if (room) room.group.visible = false;
  }
  function update(f: Motion) {
    const p = f.pose,
      fly = p.mode === "fly",
      drive = p.mode === "car",
      ride = p.mode === "bike";
    const ground = f.eye - (drive ? 1.55 : ride ? 1.68 : 1.9);
    const close = Math.abs(p.x + 67) < 58 && Math.abs(p.z - 139) < 70;
    if (close && !room)
      load("room", async () => {
        room = (await import("./foyer")).readingRoom();
        room.group.visible = false;
        scene.add(room.group);
      });
    if (ride && !bike)
      load("bike", async () => {
        bike = (await import("@libraries/xmu-traveler/bicycle")).bicycle();
        bike.root.visible = false;
        scene.add(bike.root);
      });
    if (drive && !cart)
      load("cart", async () => {
        cart = (await import("./cart")).campusCart();
        cart.root.visible = false;
        scene.add(cart.root);
      });
    if (view === "third" && !drive && !models.has(suit)) requestModel(suit);
    hide();
    if (room) {
      room.group.visible = close;
      room.slide(f.doors);
    }
    clock += f.dt;
    travelled += Math.abs(f.step);
    spin -= f.step;
    const actor = models.get(suit);
    // Keep the camera in place while a ride or a new costume streams in.
    const requested = view === "third";
    const body = document.body.dataset;
    let third = false,
      easing = false;
    let pitch = f.pitch;
    if (requested) {
      const boom = drive ? 6.7 : fly ? 5.45 : ride ? 4.85 : 4.35;
      const angle = T.MathUtils.clamp(pitch - (fly ? 0 : drive ? 0.23 : 0.118), -1.45, 0.87);
      const radius = boom * Math.cos(angle);
      pivot.set(p.x, ground + (drive ? 1.48 : ride ? 1.42 : 1.54), p.z);
      v.set(-radius * Math.sin(p.yaw), -boom * Math.sin(angle), radius * Math.cos(p.yaw)).add(
        pivot,
      );
      const clear = Math.min(boom, control.clearance(pivot, v));
      if (distance > clear || reduced.matches || !f.dt) distance = clear;
      else if (clear - distance > 0.004) {
        distance += (clear - distance) * (1 - Math.exp(-f.dt * 8));
        easing = true;
      } else distance = clear;
      third = distance > (drive ? 2.7 : ride ? 1.9 : 1.32);
      if (third) {
        camera.position.copy(pivot).lerp(v, distance / boom);
        pitch = angle;
      }
    } else distance = Infinity;
    if (!third) {
      camera.position.set(p.x, f.eye, p.z);
      if (drive) {
        camera.position.x -= 0.42 * Math.cos(p.yaw);
        camera.position.z -= 0.42 * Math.sin(p.yaw);
      }
    }
    camera.rotation.set(pitch, -p.yaw, 0, "YXZ");
    camera.fov = third
      ? 54 + (drive && !reduced.matches ? Math.min(6, Math.abs(f.speed) * 0.3) : 0)
      : 70;
    if ((third && actor && !drive) || (ride && bike)) {
      Object.assign(motion, {
        mode: p.mode,
        eye: p,
        heading: f.heading,
        feet: ground,
        inAir: fly || f.jump > 0.01,
        speed: Math.abs(f.speed),
        travelled,
        altitude: fly ? (p.height ?? 84) : 0,
        bikeSteer: f.steering,
        wheelAngle: spin / 0.335,
        crankAngle: spin / 1.29,
      });
      if (third && actor && !drive) {
        actor.root.visible = true;
        const pose = actor.update(motion, clock);
        if (body.animation !== pose) body.animation = pose;
        easing ||= actor.settling;
      }
      if (ride && bike) {
        bike.root.visible = true;
        bike.update(motion);
      }
    }
    if (drive && cart) {
      cart.root.visible = true;
      cart.root.position.set(p.x, ground, p.z);
      cart.root.rotation.y = -p.yaw;
      cart.update(spin / 0.325, f.steering);
    }
    const pedestrians = !f.interior && (!fly || (p.height ?? 84) < 45) && nearPath(p, 125);
    if (pedestrians && !crowd && document.body.dataset.ready) {
      load("visitors", async () => {
        crowd = (await import("./visitors")).visitors(scene, camera, control.ground);
      });
    }
    if (pedestrians && crowd) crowd.update(f.dt, p);
    const effective = third ? "third" : "first";
    if (body.camera !== effective) body.camera = effective;
    if (body.view !== view) body.view = view;
    const shown = third && (drive ? cart : actor) ? (drive ? "cart" : suit) : "none";
    if (body.actor !== shown) body.actor = shown;
    return easing;
  }
  return {
    get view() {
      return view;
    },
    get suit() {
      return suit;
    },
    toggle() {
      view = view === "third" ? "first" : "third";
      persist("view", view);
      distance = Infinity;
      control.redraw();
    },
    costume(next: Suit) {
      suit = next;
      persist("suit", suit);
      control.redraw();
    },
    start() {
      active = true;
      distance = Infinity;
    },
    stop() {
      active = false;
      hide();
    },
    update,
  };
}
