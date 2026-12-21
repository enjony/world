import { isSaveData, type SaveData, type SaveRecord } from "../../../../backend-service/save";
import type { Game } from "./game";

class Writer {
  pending = false;
  again = false;
  conflict = false;
  previous: string;
  constructor(
    public button: HTMLButtonElement,
    public status: HTMLElement,
    public snapshot: () => string,
    public revision: number,
  ) {
    this.previous = snapshot();
  }
  async save(force = false) {
    if (this.conflict) return;
    if (this.pending) {
      this.again = true;
      return;
    }
    const data = this.snapshot();
    if (!force && data === this.previous) return;
    this.pending = true;
    this.button.disabled = true;
    this.status.textContent = "正在保存…";
    try {
      const res = await fetch("/api/save", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: this.revision, state: JSON.parse(data) }),
        keepalive: true,
        signal: AbortSignal.timeout(7000),
      });
      if (res.status === 409) {
        this.conflict = true;
        this.status.textContent = "已有较新存档。请刷新读取，当前进度未覆盖它。";
        return;
      }
      if (!res.ok) throw Error("save");
      this.revision = (await res.json()).revision;
      this.previous = data;
      this.status.textContent = "进度已保存 · " + new Date().toLocaleTimeString();
    } catch {
      this.status.textContent = "保存失败，请检查连接后重试。";
    } finally {
      this.pending = false;
      this.button.disabled = this.conflict;
      if (this.again) {
        this.again = false;
        void this.save();
      }
    }
  }
}
function restorePrompt() {
  const dialog = document.querySelector<HTMLDialogElement>("#returning")!;
  return new Promise<boolean>((resolve) => {
    dialog.onclose = () => resolve(dialog.returnValue === "restore");
    document.getElementById("restore")!.onclick = () => dialog.close("restore");
    document.getElementById("guest")!.onclick = () => dialog.close("guest");
    window.dispatchEvent(new Event("blur"));
    dialog.showModal();
  });
}

export async function connectSaves(game: Game, prepare: (save: SaveData) => Promise<void>) {
  const button = document.querySelector<HTMLButtonElement>("#save")!;
  const status = document.querySelector<HTMLElement>("#saveStatus")!;
  const snapshot = () => JSON.stringify(game.snapshot());
  const initial = snapshot();
  let revision = 0;
  try {
    const res = await fetch("/api/save", { cache: "no-store", signal: AbortSignal.timeout(4500) });
    if (!res.ok) throw Error("load");
    const record: SaveRecord = await res.json();
    if (!Number.isSafeInteger(record.revision)) throw Error("revision");
    revision = record.revision;
    if (record.state !== null) {
      if (!isSaveData(record.state)) throw Error("data");
      // Read in parallel with the scene, but choose a safe landing only after
      // roof clearances are known. A slow save must never delay first play.
      await prepare(record.state);
      if (initial !== snapshot() && !(await restorePrompt())) {
        status.textContent = "本次游玩不保存 · 上次存档保持不变";
        return () => {};
      }
      game.restore(record.state);
      status.textContent = "已读取上次进度 · 自动保存已开启";
    } else status.textContent = "自动保存已开启 · 存档与当前浏览器关联";
  } catch {
    status.textContent = "无法读取存档，本次游玩不会覆盖已有进度。请刷新重试。";
    return () => {};
  }
  return startWriter(game, button, status, snapshot, revision, initial);
}
function startWriter(
  game: Game,
  button: HTMLButtonElement,
  status: HTMLElement,
  snapshot: () => string,
  revision: number,
  initial: string,
) {
  button.disabled = false;
  const writer = new Writer(button, status, snapshot, revision);
  if (revision === 0) writer.previous = initial;
  button.onclick = () => void writer.save(true);
  window.addEventListener("pagehide", () => void writer.save());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void writer.save();
  });
  let next = 0,
    relocations = game.relocations,
    driving = game.driving,
    count = game.visited.size;
  return (time: number) => {
    if (
      time < next &&
      driving === game.driving &&
      count === game.visited.size &&
      relocations === game.relocations
    )
      return;
    next = time + 3;
    relocations = game.relocations;
    driving = game.driving;
    count = game.visited.size;
    void writer.save();
  };
}
