import { isSaveData, type SaveData, type SaveRecord } from "../../../../backend-service/save";
import type { Game } from "./game";

const timeout = 30_000;

async function readSave(): Promise<SaveRecord> {
  const res = await fetch("/api/save", { cache: "no-store", signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw Error("load");
  const record: SaveRecord = await res.json();
  if (
    !Number.isSafeInteger(record.revision) ||
    record.revision < 0 ||
    (record.revision === 0 ? record.state !== null : !isSaveData(record.state))
  )
    throw Error("invalid save");
  return record;
}

// No PUT is allowed until the first successful GET. A slow or disconnected
// browser can keep playing and retry without giving up its current position.
async function loadSave(
  button: HTMLButtonElement,
  status: HTMLElement,
  prepare: (save: SaveData) => Promise<void>,
) {
  const label = button.textContent;
  let delay = 1500;
  for (;;) {
    try {
      const record = await readSave();
      if (record.state) await prepare(record.state);
      return record;
    } catch {
      status.textContent = "暂时无法读取存档。可以继续游玩，稍后会自动重试。";
      button.textContent = "重新读取";
      button.disabled = false;
      await new Promise<void>((resolve) => {
        function retry() {
          clearTimeout(timer);
          window.removeEventListener("online", retry);
          button.onclick = null;
          resolve();
        }
        const timer = window.setTimeout(retry, delay);
        button.onclick = retry;
        window.addEventListener("online", retry);
      });
      delay = Math.min(timeout, delay * 2);
      button.disabled = true;
      button.textContent = label;
      status.textContent = "正在读取存档…";
    }
  }
}

class Writer {
  pending = false;
  again = false;
  conflict = false;
  previous: string;
  private unconfirmed?: string;
  private offline = false;
  constructor(
    public button: HTMLButtonElement,
    public status: HTMLElement,
    public snapshot: () => string,
    public revision: number,
  ) {
    this.previous = snapshot();
  }

  private commit(data: string) {
    this.revision++;
    this.previous = data;
    this.unconfirmed = undefined;
    this.status.textContent = "进度已保存 · " + new Date().toLocaleTimeString();
  }

  private stop() {
    this.conflict = true;
    this.status.textContent = "已有较新存档。请刷新读取，当前进度未覆盖它。";
  }

  private async reconcile() {
    const record = await readSave();
    if (record.revision === this.revision) return;
    // A PUT may reach SQLite even if its response never reaches this page.
    // Only acknowledge our exact snapshot at the one expected next revision.
    if (record.revision === this.revision + 1 && this.unconfirmed === JSON.stringify(record.state))
      this.commit(this.unconfirmed);
    else this.stop();
  }

  private async write(data: string) {
    this.unconfirmed = data;
    try {
      const res = await fetch("/api/save", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: this.revision, state: JSON.parse(data) }),
        keepalive: true,
        signal: AbortSignal.timeout(timeout),
      });
      if (res.status === 409) return this.stop();
      if (!res.ok || (await res.json()).revision !== this.revision + 1) throw Error("save");
      this.commit(data);
    } catch {
      if (navigator.onLine) await this.reconcile();
      if (this.unconfirmed && !this.conflict) throw Error("save not confirmed");
    }
  }

  async save(force = false) {
    if (this.conflict) return;
    if (this.pending) {
      this.again = true;
      return;
    }
    if (!force && !this.unconfirmed && !this.offline && this.snapshot() === this.previous) return;
    if (!navigator.onLine) {
      this.offline = true;
      this.status.textContent = "网络已断开，联网后将自动保存当前进度。";
      return;
    }
    this.offline = false;
    this.pending = true;
    this.button.disabled = true;
    this.status.textContent = "正在保存…";
    try {
      // Resolve the previous attempt before sending a later snapshot, even
      // if the player happened to move back to the last confirmed position.
      if (this.unconfirmed) {
        await this.reconcile();
        if (this.conflict || (!this.unconfirmed && this.previous === this.snapshot())) return;
      }
      await this.write(this.snapshot());
    } catch {
      this.status.textContent = "暂未确认保存，稍后会自动重试。";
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
  const { state, revision } = await loadSave(button, status, prepare);
  if (state) {
    if (initial !== snapshot() && !(await restorePrompt())) {
      status.textContent = "本次游玩不保存 · 上次存档保持不变";
      return () => {};
    }
    game.restore(state);
    status.textContent = "已读取上次进度 · 自动保存已开启";
  } else status.textContent = "自动保存已开启 · 存档与当前浏览器关联";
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
  window.addEventListener("online", () => void writer.save());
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
