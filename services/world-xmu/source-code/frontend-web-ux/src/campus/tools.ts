import { MOUSE, TOUCH } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// Only the model is drawn in WebGL. Sample it synchronously after a full render
// so the context can keep preserveDrawingBuffer off for every other frame.
function setupPhoto(canvas: HTMLCanvasElement, paint: () => void) {
  const capture = el<HTMLButtonElement>("capture");
  const postcard = el<HTMLDialogElement>("postcard");
  const image = el<HTMLImageElement>("snapshot");
  const download = el<HTMLAnchorElement>("download");
  let url: string | undefined;
  postcard.addEventListener("close", () => {
    if (url) URL.revokeObjectURL(url);
    url = undefined;
    image.removeAttribute("src");
    download.removeAttribute("href");
  });
  capture.disabled = false;
  capture.onclick = () => {
    capture.disabled = true;
    const name = canvas.dataset.model === "sandbox" ? "全景沙盘" : "建筑白模";
    paint();
    canvas.toBlob((blob) => {
      capture.disabled = false;
      if (!blob || document.querySelector("dialog[open]")) {
        notify("未能保存照片，请重试");
        return;
      }
      url = URL.createObjectURL(blob);
      image.src = download.href = url;
      download.download = "厦门大学思明校区-" + name + ".png";
      el("photoTitle").textContent = "思明校区 · " + name;
      postcard.showModal();
    });
  };
}

let noticeTimer: number;
function notify(message: string) {
  const notice = el("notice");
  notice.textContent = message;
  notice.hidden = false;
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => (notice.hidden = true), 2100);
}

async function copyView(link: string) {
  try {
    await navigator.clipboard.writeText(link);
    notify("已复制当前视角链接");
  } catch {
    const dialog = el<HTMLDialogElement>("copyLink");
    const input = dialog.querySelector("input")!;
    input.value = link;
    dialog.showModal();
    input.select();
  }
}

export function setupGuide() {
  el("help").onclick = () => el<HTMLDialogElement>("guide").showModal();
  for (const dialog of document.querySelectorAll("dialog")) {
    // Native search fields otherwise consume Escape to clear their text.
    dialog.addEventListener("keydown", (event) => {
      if (
        event.key !== "Escape" ||
        event.isComposing ||
        !(event.target instanceof HTMLInputElement)
      )
        return;
      event.preventDefault();
      dialog.close();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        dialog.close();
    });
  }
  // Safari can shift the visual viewport when the search keyboard opens.
  const viewport = window.visualViewport;
  if (viewport) {
    const fit = () => {
      const style = document.documentElement.style;
      style.setProperty("--visible-height", viewport.height + "px");
      style.setProperty("--visible-top", viewport.offsetTop + "px");
    };
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    fit();
  }
}

export function setupTools(
  canvas: HTMLCanvasElement,
  orbit: OrbitControls,
  shareLink: () => string,
  paint: () => void,
  recenter: () => void,
  cancel: () => void,
) {
  const share = el<HTMLButtonElement>("share");
  share.disabled = false;
  share.onclick = () => void copyView(shareLink());
  setupPhoto(canvas, paint);
  el("recenter").onclick = recenter;

  const expand = el("expand");
  expand.onclick = () => {
    const open = expand.getAttribute("aria-expanded") !== "true";
    expand.setAttribute("aria-expanded", String(open));
    expand.textContent = open ? "收起" : "详情";
    expand.closest("section")!.scrollTop = 0;
  };
  function drag(pan: boolean) {
    orbit.mouseButtons.LEFT = pan ? MOUSE.PAN : MOUSE.ROTATE;
    orbit.touches.ONE = pan ? TOUCH.PAN : TOUCH.ROTATE;
    canvas.dataset.drag = pan ? "pan" : "rotate";
    el("rotate").setAttribute("aria-pressed", String(!pan));
    el("pan").setAttribute("aria-pressed", String(pan));
  }
  el("rotate").onclick = () => drag(false);
  el("pan").onclick = () => drag(true);
  drag(false);

  const actions = new Map([
    ["h", "help"],
    ["p", "capture"],
    ["c", "recenter"],
    ["n", "north"],
    ["/", "browse"],
    ["home", "overview"],
    ["=", "plus"],
    ["+", "plus"],
    ["-", "minus"],
  ]);
  window.addEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      document.querySelector("dialog[open]") ||
      !(event.target instanceof HTMLElement)
    )
      return;
    if (event.key === "Escape") {
      cancel();
      return;
    }
    if (event.target.isContentEditable || event.target.closest("input,textarea,select")) return;
    const key = event.key.toLowerCase();
    const action = actions.get(key);
    if (action) {
      event.preventDefault();
      if (!event.repeat || action === "plus" || action === "minus") el(action).click();
      return;
    }
    const x = key === "a" || key === "arrowleft" ? 1 : key === "d" || key === "arrowright" ? -1 : 0;
    const y = key === "w" || key === "arrowup" ? 1 : key === "s" || key === "arrowdown" ? -1 : 0;
    if (x || y) {
      event.preventDefault();
      const step = event.shiftKey ? 100 : 36;
      orbit.pan(x * step, y * step);
    }
  });
}
