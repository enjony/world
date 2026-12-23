import type { Explorer, SavedPosition } from "./player";
import { route } from "./places";
// Changing perspective while previewing a link must not save that location.
export const viewKey = "world-xmu-malaysia.v1.perspective";
export const saveKey = "world-xmu-malaysia.v1.position";
export const photoKey = (code: string) => "world-xmu-malaysia.v1.photo." + code;

type Save = { version: 1; campus: 377510; position: SavedPosition; evening: boolean };
export type Photo = { src: string; date: number; evening: boolean };
const photoLimit = 1_300_000;
const writeFailed = "存储空间不足，位置未能保存";
function restorable(value: Photo | null): value is Photo {
  return (
    typeof value?.src === "string" &&
    value.src.length < photoLimit &&
    (value.src.length - "data:image/jpeg;base64,".length) % 4 === 0 &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.src) &&
    Number.isFinite(value.date) &&
    typeof value.evening === "boolean"
  );
}
export function localStore() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
// Position and photographs never leave the browser. A newly opened tab must
// not silently roll a newer save back to the last position it read.
export class Journal {
  private last: string | null = null;
  private invalid = false;
  private changed = false;
  private seen = new Map<string, string | null>();
  warning = "";
  album = new Map<string, Photo>();
  constructor(private storage?: Pick<Storage, "getItem" | "setItem">) {}
  get thirdPerson() {
    try {
      return this.storage?.getItem(viewKey) === "third";
    } catch {
      return false;
    }
  }
  rememberView(third: boolean) {
    try {
      this.storage?.setItem(viewKey, third ? "third" : "first");
      return !!this.storage;
    } catch {
      return false;
    }
  }
  read(player: Explorer) {
    if (!this.storage) {
      this.warning = "当前浏览器未启用本地存档";
      return false;
    }
    for (const { code } of route) {
      try {
        const raw = this.storage.getItem(photoKey(code));
        if (raw !== null) {
          const stored = JSON.parse(raw);
          if (!restorable(stored)) throw new Error("Invalid postcard");
          this.album.set(code, stored);
        }
        this.seen.set(code, raw);
      } catch {
        this.warning = "部分照片无法读取，已保留原文件";
      }
    }
    try {
      this.last = this.storage.getItem(saveKey);
      if (this.last === null) return false;
      const data = JSON.parse(this.last) as Save;
      if (
        data?.version !== 1 ||
        data.campus !== 377510 ||
        typeof data.evening !== "boolean" ||
        !data.position ||
        !player.restore(data.position)
      )
        throw new Error("Incompatible save");
      return data.evening;
    } catch {
      this.invalid = true;
      this.warning = "未能恢复上次的位置，已保留原存档";
      return false;
    }
  }
  touch() {
    this.changed = true;
  }
  flush(player: Explorer, evening: boolean) {
    if (!this.changed || !this.storage || this.invalid) return;
    const value: Save = { campus: 377510, version: 1, position: player.snapshot(), evening };
    const raw = JSON.stringify(value);
    if (this.last === raw) {
      this.changed = false;
      return;
    }
    try {
      if (this.storage.getItem(saveKey) !== this.last) {
        this.invalid = true;
        this.warning = "其他页面已更新进度，刷新后可继续保存";
        return;
      }
      this.storage.setItem(saveKey, raw);
      this.last = raw;
      this.changed = false;
      if (this.warning === writeFailed) this.warning = "";
    } catch {
      // Retry on the next flush, including the check for a newer tab's save.
      this.warning = writeFailed;
    }
  }
  take(code: string, item: Photo) {
    if (!route.some((p) => p.code === code)) throw new Error("Unknown postcard");
    // Keep this session's picture available to download even if it cannot be persisted.
    this.album.set(code, item);
    if (!this.storage || !restorable(item)) return false;
    try {
      const key = photoKey(code);
      if (!this.seen.has(code) || this.storage.getItem(key) !== this.seen.get(code)) return false;
      const raw = JSON.stringify(item);
      this.storage.setItem(key, raw);
      this.seen.set(code, raw);
      return true;
    } catch {
      return false;
    }
  }
}

export function photograph(canvas: HTMLCanvasElement, evening: boolean): Photo {
  const sheet = document.createElement("canvas");
  const scale = Math.min(1, 1120 / Math.max(canvas.width, canvas.height));
  sheet.width = Math.round(canvas.width * scale);
  sheet.height = Math.round(canvas.height * scale);
  const ctx = sheet.getContext("2d", { alpha: false })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, sheet.width, sheet.height);
  let src = sheet.toDataURL("image/jpeg", 0.86);
  if (src.length >= photoLimit) src = sheet.toDataURL("image/jpeg", 0.74);
  return { src, date: Date.now(), evening };
}
