import { downloadParts, type ResourceParts } from "./parts";
import { warmPause, whenWarm } from "./warm";

declare const __IMAGE_PARTS__: Record<string, ResourceParts>;

// Keep the manifest and image helpers out of the initial application bundles.
// Development serves the original files directly.
function imageParts(path: string) {
  return typeof __IMAGE_PARTS__ === "undefined" ? undefined : __IMAGE_PARTS__[path];
}

export async function imageBlob(
  path: string,
  signal?: AbortSignal,
  priority: RequestPriority = "low",
) {
  signal?.throwIfAborted();
  const parts = imageParts(path);
  if (parts) {
    // Optional textures recheck visibility and bandwidth before each slice,
    // including the first slice of the next atlas. A selected photo bypasses
    // the background queue even if both optional readers are parked.
    const data = await downloadParts(parts, {
      priority,
      signal,
      speculative: priority === "low" ? warmPause() : undefined,
    });
    signal?.throwIfAborted();
    return new Blob([data], { type: "image/webp" });
  }
  if (priority === "low") await new Promise<void>(whenWarm);
  signal?.throwIfAborted();
  const response = await fetch(path, { priority, signal });
  if (!response.ok) throw Error(path + " HTTP " + response.status);
  return response.blob();
}

// A displayed sheet keeps its URL available for opening or saving the image.
// Replacing the selection or closing the sheet releases it.
export async function referenceUrl(path: string, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!imageParts(path)) return path;
  const blob = await imageBlob(path, signal, "high");
  signal.throwIfAborted();
  const url = URL.createObjectURL(blob);
  signal.addEventListener("abort", () => URL.revokeObjectURL(url), { once: true });
  return url;
}

async function decode(path: string) {
  const blob = await imageBlob(path);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The gate and district can request the same foliage while either is loading.
// They need separate disposable textures but can share one decoded image.
const textures = new Map<string, Promise<HTMLImageElement>>();
export function textureImage(path: string) {
  let image = textures.get(path);
  if (!image) {
    image = decode(path);
    textures.set(path, image);
    void image.catch(() => textures.delete(path));
  }
  return image;
}
