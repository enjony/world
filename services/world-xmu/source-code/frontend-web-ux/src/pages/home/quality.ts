import { loadDistrictShaders, sceneDraw } from "./draw-scene";
import type * as T from "three";
import { profiles, renderRatio, type Tier } from "../../shared/quality";

export function resolution(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, grade: Tier) {
  const canvas = renderer.domElement;
  const { minimum } = profiles[grade];
  // Optional full-resolution stills. Play keeps its adaptive frame budget.
  const still = new URLSearchParams(location.search).get("still") === "4k" && grade === "high";
  let scale = 1,
    avg = 16,
    next = 1;
  let mapStill = false;
  const eye = camera.position.clone(),
    direction = camera.quaternion.clone();
  let moved = 0;
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio =
      still && !document.getElementById("viewfinder")?.hidden
        ? Math.min(devicePixelRatio, 4096 / Math.max(w, h), Math.sqrt(12582912 / (w * h)))
        : renderRatio(grade, w, h, devicePixelRatio) * (mapStill ? 1 : scale);
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    camera.aspect = w / h;
    if (document.getElementById("viewfinder")?.hidden) camera.fov = w < h ? 66 : 61;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  let lastStill = false;
  return (t: number, dt: number) => {
    if (still) {
      const capture = !document.getElementById("viewfinder")?.hidden;
      if (capture !== lastStill) {
        lastStill = capture;
        resize();
      }
      if (capture) return;
    }
    // While orbiting, keep the play budget. Resolve the settled desktop
    // map at native detail so thin roof ridges and markings remain legible.
    if (grade === "high") {
      const moving =
        camera.position.distanceToSquared(eye) > 0.1 ||
        camera.quaternion.angleTo(direction) > 0.001;
      if (moving) {
        moved = t;
        eye.copy(camera.position);
        direction.copy(camera.quaternion);
      }
      const settled = !!document.getElementById("viewfinder")?.dataset.bird && t - moved > 0.32;
      if (settled !== mapStill) {
        mapStill = settled;
        resize();
      }
      if (mapStill) return;
    }
    // A deliberately paced traffic tick gives no information about GPU speed.
    if (!dt) return;
    if (dt < 200) avg += 0.055 * (dt - avg);
    if (t < next) return;
    const previous = scale;
    const slow = grade === "high" ? 22 : 29;
    scale = Math.max(minimum, Math.min(1, scale + (avg > slow ? -0.12 : avg < 17.6 ? 0.06 : 0)));
    if (previous !== scale) resize();
    next = t + 1.6;
  };
}

export async function graphics(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  sun: T.DirectionalLight,
  renderer: T.WebGLRenderer,
  tier: Tier,
) {
  const canvas = renderer.domElement;
  if (tier === "high") {
    try {
      const { desktop } = await import("./desktop");
      const draw = desktop(scene, camera, sun, renderer);
      announce(canvas, tier);
      return draw;
    } catch (error) {
      console.warn("Desktop effects unavailable", error);
      tier = "balanced";
    }
  }
  if (scene.userData.streamingGate)
    scene.userData.loadDistrictShaders = () => loadDistrictShaders(scene, camera, renderer);
  announce(canvas, tier);
  const draw = sceneDraw(renderer, camera);
  return (sky: () => void) => {
    sky();
    draw(scene);
  };
}

function announce(canvas: HTMLCanvasElement, tier: Tier) {
  const high = tier === "high";
  Object.assign(canvas.dataset, {
    quality: tier,
    cascades: high ? "3" : "1",
    ao: high ? "on" : "off",
    ssr: high ? "on" : "off",
  });
  document.getElementById("quality")!.textContent = high
    ? "高画质 · AO / SSR · 三级阴影"
    : tier === "mobile"
      ? "移动端 · 流畅模式"
      : "均衡画质";
}
