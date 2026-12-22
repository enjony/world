// Keep this entry dependency free of Three and scene data. Model transfers
// can start while the browser downloads and evaluates the game bundle.
import { heroTransfer, egretTransfer, unpackHero } from "./hero-transfer";
import { egret } from "./outfits";
import { districtTransfer, simingTransfer } from "./siming-transfer";

export const campusFile = import.meta.env.PROD ? simingTransfer : "siming.glb";
export const dockFile = "watersports.glb";
export function heroFile(armor: boolean) {
  if (armor) return import.meta.env.PROD ? egretTransfer : "egret.glb";
  return import.meta.env.PROD ? heroTransfer : "hero.glb";
}
const pending = new Map<string, Promise<ArrayBuffer>>();

// Keep the existing four camera key and the five paired photograph views
// ("思源谷 · 水上训练基地") distinct. The map label should reach the former.
export const dockView = "情人谷水上训练基地";
export function viewpointName(search: URLSearchParams) {
  const name = search.get("place");
  switch (name) {
    case "水上运动中心":
    case "思源谷水上运动中心":
    case "水上训练基地":
    case "水上运动基地":
      return dockView;
    default:
      return name;
  }
}

export function dockRequested(search = new URLSearchParams(location.search)) {
  return viewpointName(search) === dockView;
}

async function request(file: string): Promise<ArrayBuffer> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch("/assets/" + file, {
        signal: AbortSignal.timeout(45000),
      });
      if (response.status === 404 && file === heroTransfer) return request("hero.glb");
      if (response.status === 404 && file === egretTransfer) return request("egret.glb");
      if (response.status === 404 && (file === simingTransfer || file === districtTransfer)) {
        // Older static releases may only have the original GLB.
        throw new MissingTransfer();
      }
      if (!response.ok) throw new Error(file + " HTTP " + response.status);
      const bytes = await response.arrayBuffer();
      const header = new DataView(bytes);
      if (
        bytes.byteLength < 20 ||
        header.getUint32(0, true) !== 0x46546c67 ||
        header.getUint32(8, true) !== bytes.byteLength
      )
        throw new Error(file + " incomplete model");
      return file === heroTransfer || file === egretTransfer ? unpackHero(bytes) : bytes;
    } catch (error) {
      if (error instanceof MissingTransfer || attempt >= 1) throw error;
      if (!navigator.onLine)
        await new Promise<void>((resolve) =>
          window.addEventListener("online", () => resolve(), { once: true }),
        );
      else await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
}

export class MissingTransfer extends Error {}

function transfer(file: string) {
  let job = pending.get(file);
  if (!job) {
    job = request(file);
    pending.set(file, job);
    // Warming may precede a consumer by several seconds.
    void job.catch(() => {});
  }
  return job;
}

export function directView(search = new URLSearchParams(location.search)) {
  return ["place", "gate", "college", "scene"].some((k) => search.has(k));
}

export function warmDistrict() {
  if (import.meta.env.PROD) transfer(districtTransfer);
}
export function warmModels(outfit: number = egret) {
  if (dockRequested()) transfer(dockFile);
  transfer(campusFile);
  transfer(heroFile(outfit === egret));
  if (directView()) warmDistrict();
}

export async function modelBytes(file: string) {
  const job = transfer(file);
  try {
    return await job;
  } finally {
    // The loader now owns the buffer. Do not retain the complete file after
    // creating its GPU resources and collision surfaces.
    if (pending.get(file) === job) pending.delete(file);
  }
}
