import { isSaveData, type SaveData, type SaveRecord } from "../../../../backend-service/save";
import type { Game } from "./game";

export const saveKey = "world-xmu:save:v1";
const unavailable = "本机存储不可用，当前进度未保存。请检查浏览器的存储权限或可用空间。";

// Keep the exact value we read. Even two tabs that start at revision zero
// must not silently overwrite one another on visibilitychange or pagehide.
export function localSave() {
  let raw: string | null;
  try {
    raw = localStorage.getItem(saveKey);
  } catch {
    return { error: unavailable };
  }
  if (raw === null) return { raw, revision: 0, state: null };
  try {
    const record: SaveRecord = JSON.parse(raw);
    if (Number.isSafeInteger(record.revision) && record.revision > 0 && isSaveData(record.state))
      return { raw, revision: record.revision, state: record.state };
  } catch {
    // Keep unrecognized data intact, including saves from a newer release.
  }
  return { error: "无法读取本机存档，已停止自动保存，原存档保持不变。" };
}

function confirmImport() {
  const dialog = document.querySelector<HTMLDialogElement>("#returning")!;
  dialog.returnValue = "";
  return new Promise<boolean>((resolve) => {
    dialog.onclose = () => resolve(dialog.returnValue === "restore");
    document.getElementById("restore")!.onclick = () => dialog.close("restore");
    document.getElementById("guest")!.onclick = () => dialog.close("guest");
    dialog.showModal();
  });
}

export async function connectSaves(
  game: Game,
  prepare: (save: SaveData) => Promise<void>,
  record = localSave(),
  // Temporary outings own a separate position. Even a pagehide during
  // a timed run must save the traveller left behind in free roam.
  snapshot = () => game.snapshot(),
) {
  const button = document.querySelector<HTMLButtonElement>("#save")!;
  const legacy = document.querySelector<HTMLButtonElement>("#importSave")!;
  const status = document.querySelector<HTMLElement>("#saveStatus")!;
  if (record.error !== undefined) {
    status.textContent = record.error;
    return () => {};
  }
  let { raw, revision } = record;
  if (record.state) {
    // A missing surface is a startup failure. Let the player refresh before
    // showing a different location or enabling any writes to the save.
    await prepare(record.state);
    try {
      game.restore(record.state);
      status.textContent = "已读取本机进度 · 自动保存已开启";
    } catch {
      status.textContent = "无法载入存档所在场景，请刷新重试。原存档保持不变。";
      return () => {};
    }
  } else status.textContent = "进度自动保存在此浏览器中";

  let previous = JSON.stringify(game.snapshot());
  let conflict = false;
  function stop() {
    conflict = button.disabled = legacy.disabled = true;
    status.textContent = "另一个页面已更改本机存档，请刷新读取。当前进度未覆盖它。";
  }

  function write(state: SaveData, force = false) {
    if (conflict) return false;
    const data = JSON.stringify(state);
    if (!force && previous === data) return false;
    if (!isSaveData(state)) {
      status.textContent = "当前进度无效，未覆盖上次存档。";
      return false;
    }
    try {
      if (localStorage.getItem(saveKey) !== raw) {
        stop();
        return false;
      }
      const next = JSON.stringify({ revision: revision + 1, state });
      localStorage.setItem(saveKey, next);
      raw = next;
      revision++;
      previous = data;
      status.textContent = "进度已保存到本机 · " + new Date().toLocaleTimeString();
      return true;
    } catch {
      status.textContent = unavailable;
      return false;
    }
  }
  button.disabled = legacy.disabled = false;
  button.onclick = () => write(snapshot(), true);
  // Older saves are scoped to an HttpOnly /api cookie. Only an explicit
  // import reads that API. Never send local progress back to the server.
  legacy.onclick = async () => {
    legacy.disabled = true;
    status.textContent = "正在查找旧存档…";
    try {
      const res = await fetch("/api/save", {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw Error("load");
      const { state, revision }: SaveRecord = await res.json();
      if (revision === 0 && state === null) {
        status.textContent = "此浏览器没有旧版存档。";
        return;
      }
      if (!Number.isSafeInteger(revision) || revision < 1 || !isSaveData(state))
        throw Error("invalid");
      await prepare(state);
      if (conflict) return;
      if (!document.querySelector("#menu[open]") || document.querySelector("#trialPanel[open]")) {
        status.textContent = "导入已取消，本机进度保持不变。";
        return;
      }
      if (!(await confirmImport())) {
        status.textContent = "已取消导入，本机进度保持不变。";
        return;
      }
      if (!write(state, true)) return;
      game.restore(state);
      status.textContent = "已将旧存档导入本机 · 自动保存已开启";
      document.querySelector<HTMLDialogElement>("#menu")!.close();
    } catch {
      status.textContent = "旧存档导入失败，请稍后重试。";
    } finally {
      legacy.disabled = conflict;
    }
  };
  window.addEventListener("storage", (e) => {
    if (
      e.storageArea === localStorage &&
      (e.key === saveKey || e.key === null) &&
      e.newValue !== raw
    )
      stop();
  });
  const save = () => write(snapshot());
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  let next = 0,
    relocations = game.relocations,
    driving = game.driving,
    count = game.visited.size;
  return (time: number, pause = false) => {
    if (
      !pause &&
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
    save();
  };
}
