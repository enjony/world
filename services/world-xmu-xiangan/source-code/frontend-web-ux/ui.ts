export const byId = <T extends Element = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as unknown as T;
export function write(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}
const icons: Record<string, string> = {
  campus: "M2 9h20L12 3 2 9Zm2 3h16M6 12v7m4-7v7m4-7v7m4-7v7M4 19h16M2 22h20",
  search: "M19 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM17 16l5 6",
  link: "M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2",
  photo: "M3 6h4l2-3h6l2 3h4v14H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2m0 3h.01",
  out: "M6 18 18 6M7 6h11v11",
  layers: "M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  path: "M6 17h10a3 3 0 1 0 0-6H8a3 3 0 0 1 0-6h9M14 2l3 3-3 3M6 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  north: "M12 1 7 12h10Z M7 12l5 11 5-11Z",
  target: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5m-11 0h.01",
  fit: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  close: "M6 6l12 12M6 18 18 6",
  orbit: "M6 10C0 11-1 17 12 17c12 0 13-6 6-7M9 14l3 3-3 3M12 4v7",
  muted: "M3 9v6h4l6 5V4L7 9Zm14 1 5 5m0-5-5 5",
  sound: "M3 9v6h4l6 5V4L7 9Zm14 0q3 3 0 6m3-9q6 6 0 12",
  pause: "M8 5v14m8-14v14",
  eye: "M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  bike: "M9 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm14 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 16l4-7h7l-4 7-4-10H6m4 0H8m11 10L15 4h4",
  car: "M3 16v-5l2-1 2-5h10l2 5 2 1v5ZM5 10h14m-13 3h2m8 0h2M5 16v3h2v-3m10 0v3h2v-3",
  flight: "M12 21 2 4l10 5 10-5-10 17ZM12 9v12",
  moon: "M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1",
  arrow: "M12 2 4 21l8-4 8 4Z",
};
export function icon(el: HTMLElement, name: string) {
  el.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (name === "arrow" ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="' +
    (name === "pause" ? 3 : name === "north" ? 1 : 1.8) +
    '" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[name] +
    '"/>' +
    (name === "north" ? '<path fill="#e4774e" stroke="none" d="M12 1 7 12h10Z"/>' : "") +
    "</svg>";
}
export function initUI() {
  for (const item of document.querySelectorAll<HTMLElement>("[data-icon]")) {
    icon(item, item.dataset.icon!);
    if (item.title) item.setAttribute("aria-label", item.title);
  }
  const sheet = byId<HTMLDialogElement>("sheet");
  byId("close").onclick = closeSheet;
  sheet.addEventListener("click", (e) => {
    if (
      e.target === sheet &&
      !(
        e.clientX >= sheet.offsetLeft &&
        e.clientX <= sheet.offsetLeft + sheet.offsetWidth &&
        e.clientY >= sheet.offsetTop &&
        e.clientY <= sheet.offsetTop + sheet.offsetHeight
      )
    )
      closeSheet();
  });
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeSheet();
  });
}
export const modal = () => byId<HTMLDialogElement>("sheet").open;
export function closeSheet() {
  const dialog = byId<HTMLDialogElement>("sheet");
  if (dialog.open) {
    dialog.close();
    window.dispatchEvent(new Event("xa-resume"));
  }
}
export function openSheet(title: string) {
  const el = byId<HTMLDialogElement>("sheet");
  write(byId("sheetTitle"), title);
  const body = byId("content");
  body.replaceChildren();
  if (!el.open) {
    document.exitPointerLock?.();
    window.dispatchEvent(new Event("xa-pause"));
    el.showModal();
  }
  el.scrollTop = 0;
  return body;
}
export function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  text = "",
  cls = "",
) {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  parent.append(el);
  return el;
}
export function button(parent: HTMLElement, text: string, fn: () => void, cls = "") {
  const b = add(parent, "button", text, cls);
  b.onclick = fn;
  return b;
}
let timer = 0;
export function toast(text: string, duration = 2500) {
  const el = byId("toast");
  write(el, text);
  el.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (el.hidden = true), duration);
}
export function share(url: string) {
  const show = () => {
    const body = openSheet("复制视角链接");
    const input = add(body, "input");
    input.value = url;
    input.readOnly = true;
    input.select();
  };
  if (!navigator.clipboard?.writeText) return show();
  navigator.clipboard.writeText(url).then(() => toast("已复制视角链接"), show);
}
export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.download = name + ".jpg";
  a.href = url;
  a.click();
}
export function storage<T>(key: string, fallback: T, valid: (value: any) => boolean): T {
  try {
    const v = JSON.parse(localStorage.getItem("xiangan:" + key) ?? "null");
    if (valid(v)) return v;
  } catch {}
  return fallback;
}
export function persist(key: string, value: unknown) {
  try {
    localStorage.setItem("xiangan:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function keyTarget(e: KeyboardEvent) {
  return (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.isComposing ||
    modal() ||
    (e.target instanceof HTMLElement && e.target.matches("input,textarea,select,[contenteditable]"))
  );
}
