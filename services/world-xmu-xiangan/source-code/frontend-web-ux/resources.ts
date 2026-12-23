import { Texture } from "three";
declare const XA_ASSETS: Record<string, string[]>;
const assets = XA_ASSETS;

export async function modelBytes(name: "campus.glb" | "bench.glb" | "egret.glb" | "lanyu.glb") {
  const parts = await Promise.all(
    assets[name].map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw Error("Cannot load " + url);
      return response.arrayBuffer();
    }),
  );
  if (name === "bench.glb") return parts[0];
  return new Response(
    new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

type Connection = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };
const connection = (navigator as Navigator & { connection?: Connection }).connection;
const disabled = new URLSearchParams(location.search).get("prefetch") === "0";
function canPrefetch() {
  return (
    !disabled &&
    !document.hidden &&
    navigator.onLine &&
    !connection?.saveData &&
    !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "") &&
    (connection?.downlink ?? 10) >= 1.5
  );
}

function image(url: string, priority: "low" | "high") {
  const img = new Image();
  img.decoding = "async";
  img.fetchPriority = priority;
  img.src = url;
  return img;
}

// Keep the tiny overview textures live until a player approaches the ground.
// The prefetch and the explicit action share each in-flight image and decode.
export function campusTextures(compact: boolean) {
  const maps = new Map<string, Texture>();
  const pending = new Map<string, { img: HTMLImageElement; decoded: Promise<HTMLImageElement> }>();
  const ready = new Set<string>();
  const neutral = document.createElement("canvas");
  neutral.width = neutral.height = 1;
  const context = neutral.getContext("2d")!;
  context.fillStyle = "#8080ff";
  context.fillRect(0, 0, 1, 1);
  const previews = new Map<string, HTMLImageElement>();
  function previewsForColor() {
    // Only colored scenes use the eight tiny day textures. Start them with
    // the terrain parse and keep the image itself for loadAsync to decode.
    for (const [key, urls] of Object.entries(assets)) {
      if (key.startsWith("preview/")) previews.set(key.slice(8), image(urls[0], "high"));
    }
  }
  const loader = {
    async loadAsync(path: string) {
      const name = path.slice("/materials/".length).replace("_1k.jpg", ".webp");
      const normal = name.endsWith("_nor_gl.webp");
      if (normal && compact) return null;
      const source = normal
        ? neutral
        : (previews.get(name) ?? image(assets["preview/" + name][0], "high"));
      previews.delete(name);
      if (source instanceof HTMLImageElement) await source.decode();
      const texture = new Texture(source);
      texture.needsUpdate = true;
      maps.set(name, texture);
      return texture;
    },
  };
  function request(name: string, priority: "low" | "high") {
    const active = pending.get(name);
    if (active) {
      if (priority === "high") active.img.fetchPriority = "high";
      return active.decoded;
    }
    const img = image(assets[name][0], priority);
    const decoded = img
      .decode()
      .then(() => img)
      .catch((error) => {
        pending.delete(name);
        throw error;
      });
    pending.set(name, { img, decoded });
    return decoded;
  }
  let explicit = false;
  let stopWarming: (() => void) | undefined;
  function prefetch() {
    if (disabled || explicit || stopWarming) return;
    // Only warm the two most likely south-gate materials. Pause between loads.
    const queue = ["granite_tile_diff.webp", "leafy_grass_diff.webp"].filter(
      (n) => maps.has(n) && !pending.has(n),
    );
    if (!queue.length) return;
    let busy = false;
    // A map can switch layers while an idle callback or a download is pending.
    // Keep decoded images available, but detach observers and drop the queue.
    const stop = () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      connection?.removeEventListener("change", resume);
      if (stopWarming === stop) stopWarming = undefined;
    };
    const resume = async () => {
      if (busy || stopWarming !== stop || !canPrefetch()) return;
      busy = true;
      while (stopWarming === stop && !explicit && queue.length && canPrefetch()) {
        const name = queue.shift()!;
        try {
          await request(name, "low");
        } catch {
          stop();
          break;
        }
      }
      busy = false;
      if (!queue.length || explicit) stop();
    };
    stopWarming = stop;
    window.addEventListener("online", resume);
    connection?.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    if (window.requestIdleCallback) window.requestIdleCallback(resume);
    else setTimeout(resume, 250);
  }
  let work: Promise<void> | undefined;
  function detail(draw: () => void) {
    if (work) return work;
    explicit = true;
    stopWarming?.();
    const queue = [...maps.keys()]
      .filter((n) => !ready.has(n))
      .sort((a, b) => Number(a.endsWith("_nor_gl.webp")) - Number(b.endsWith("_nor_gl.webp")));
    if (!queue.length) return;
    async function next() {
      while (queue.length) {
        const name = queue.shift()!;
        try {
          const img = await request(name, "high");
          const texture = maps.get(name)!;
          // A WebGL texture allocated for the preview cannot grow in place.
          // Free its immutable storage before uploading the full image.
          texture.dispose();
          texture.image = img;
          texture.needsUpdate = true;
          pending.delete(name);
          ready.add(name);
        } catch {
          // A failed optional request leaves the working overview in place.
        }
      }
    }
    work = Promise.all(Array.from({ length: 4 }, next)).then(() => {
      document.body.dataset.detail = ready.size === maps.size ? "ready" : "partial";
      draw();
    });
    return work;
  }
  return { loader, previewsForColor, prefetch, detail, pause: () => stopWarming?.() };
}
