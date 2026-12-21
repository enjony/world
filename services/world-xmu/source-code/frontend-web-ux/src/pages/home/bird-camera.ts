import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import { terrainHeight } from "./relief";
import type { Point } from "./game";

const { clamp, degToRad } = MathUtils;
const initial = () => ({ x: -541, z: -188, yaw: 0.82, pitch: 0.674, range: 1350 });

// Pan on the plane under the focus instead of rotating an eye fixed in space.
export function birdCamera(
  camera: PerspectiveCamera,
  active: () => boolean,
  pick: (x: number, y: number) => void,
) {
  const canvas = document.getElementById("world") as HTMLCanvasElement;
  const target = new Vector3();
  const pointers = new Map<number, PointerEvent>();
  const state = initial();
  let down: PointerEvent | undefined;
  const reset = () => {
    Object.assign(state, initial());
    pointers.clear();
    down = undefined;
  };
  const zoom = (factor: number) => {
    state.range = clamp(state.range * factor, 144, 1720);
  };
  const turn = (angle: number) => {
    state.yaw += angle;
  };
  const focus = (point: Point, range = 340) => {
    state.x = point.x;
    state.z = point.z;
    state.range = range;
  };
  const inclination = () =>
    state.pitch + (1.42 - state.pitch) * MathUtils.smoothstep(1 - camera.aspect, 0, 0.52) * 0.326;
  function pan(dx: number, dy: number) {
    const s = Math.sin(state.yaw),
      c = Math.cos(state.yaw);
    const metres = (2 * state.range * Math.tan(degToRad(camera.fov / 2))) / canvas.clientHeight;
    const ground = dy / Math.sin(inclination());
    state.x = clamp(state.x - (dx * c + ground * s) * metres, -1680, 1370);
    state.z = clamp(state.z - (ground * c - dx * s) * metres, -860, 610);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!active() || e.button === 1) return;
    pointers.set(e.pointerId, e);
    down = pointers.size === 1 && e.button === 0 ? e : undefined;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const a = pointers.get(e.pointerId);
    if (!a || !active()) return;
    pointers.set(e.pointerId, e);
    if (down && Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) > 5)
      down = undefined;
    const dx = e.clientX - a.clientX,
      dy = e.clientY - a.clientY;
    const b = Array.from(pointers.values()).find((o) => o.pointerId !== e.pointerId);
    if (b) {
      const px = a.clientX - b.clientX,
        py = a.clientY - b.clientY;
      const d = Math.hypot(px + dx, py + dy);
      if (d > 8 && Math.hypot(px, py) > 8) {
        zoom(Math.hypot(px, py) / d);
        turn(Math.atan2(px * dy - py * dx, px * (px + dx) + py * (py + dy)));
      }
      pan(dx / 2, dy / 2);
    } else if (e.buttons === 2 || e.shiftKey) {
      turn(-dx * 0.006);
      state.pitch = clamp(state.pitch + dy * 0.005, 0.55, 1.42);
    } else if (!down) pan(dx, dy);
  });
  canvas.addEventListener("contextmenu", (e) => {
    if (active()) e.preventDefault();
  });
  canvas.addEventListener("pointerup", (e) => {
    if (
      active() &&
      down?.pointerId === e.pointerId &&
      Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) <= 5
    )
      pick(e.clientX, e.clientY);
    pointers.delete(e.pointerId);
    down = undefined;
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    pointers.delete(e.pointerId);
    down = undefined;
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!active() || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const before = state.range;
      zoom(Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 0.04 : 0.002), -0.45, 0.45)));
      const ratio = 1 - before / state.range;
      pan((e.clientX - innerWidth / 2) * ratio, (e.clientY - innerHeight / 2) * ratio);
    },
    { passive: false },
  );
  function update() {
    const { x, z, yaw, range } = state;
    const pitch = inclination();
    const ground = terrainHeight(x, z);
    target.set(x, ground + 6, z);
    const arm = range * Math.cos(pitch);
    const cx = x + arm * Math.sin(yaw),
      cz = z + arm * Math.cos(yaw);
    camera.position.set(
      cx,
      Math.max(terrainHeight(cx, cz) + 55, target.y + range * Math.sin(pitch)),
      cz,
    );
    camera.lookAt(target);
    camera.near = Math.max(12, range * 0.09);
    camera.far = 3100;
    camera.fov = clamp(32 / Math.sqrt(camera.aspect / 1.48), 30, 55);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return target;
  }
  return { state, reset, zoom, turn, pan, focus, update };
}
