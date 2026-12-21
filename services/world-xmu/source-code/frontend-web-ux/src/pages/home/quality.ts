import type * as T from "three";

export type Tier = "high" | "balanced" | "mobile";

export function qualityTier(
  agent: string,
  touches: number,
  gpu: string,
  choice: string | null,
): Tier {
  // iPadOS desktop mode reports Macintosh and a multi-touch screen.
  if (/Android|iPhone|iPad|Mobile/i.test(agent) || (/Macintosh/.test(agent) && touches > 1))
    return "mobile";
  if (choice === "balanced") return "balanced";
  if (choice === "high") return "high";
  const accelerated =
    /Apple (?:M\d|GPU)|GeForce|Quadro|NVIDIA RTX|Radeon (?:Pro|RX)|Intel.*Arc\(TM\) A\d/i.test(gpu);
  return accelerated && /Chrome\/|Edg\//.test(agent) ? "high" : "balanced";
}

export function detect(gl: WebGL2RenderingContext) {
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : "";
  return qualityTier(
    navigator.userAgent,
    navigator.maxTouchPoints,
    gpu,
    new URLSearchParams(location.search).get("quality"),
  );
}

export function resolution(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, grade: Tier) {
  const canvas = renderer.domElement;
  const [budget, dpr, minimum] =
    grade === "high"
      ? ([3686400, 2, 0.58] as const)
      : grade === "mobile"
        ? ([820000, 1.34, 0.66] as const)
        : ([1500000, 1.5, 0.65] as const);
  // Optional full-resolution stills. Play keeps its adaptive frame budget.
  const still = new URLSearchParams(location.search).get("still") === "4k" && grade === "high";
  let scale = 1,
    avg = 16,
    next = 1;
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio =
      still && !document.getElementById("viewfinder")?.hidden
        ? Math.min(devicePixelRatio, 4096 / Math.max(w, h), Math.sqrt(12582912 / (w * h)))
        : Math.min(devicePixelRatio, dpr, Math.sqrt(budget / (w * h))) * scale;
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
    if (dt > 0 && dt < 200) avg += 0.055 * (dt - avg);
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
  announce(canvas, tier);
  return (sky: () => void) => {
    sky();
    renderer.render(scene, camera);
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
