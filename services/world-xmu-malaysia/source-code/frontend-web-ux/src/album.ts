import type { Journal, Photo } from "./progress";
import { route } from "./places";

type Card = { name: string; code: string; img?: Photo };

// Preserve the camera's aspect ratio, including portrait photos taken on a
// phone. Keep the full frame one tap away without leaving the walk in Safari.
export function openAlbum(
  root: HTMLElement,
  journal: Journal,
  last: Photo | undefined,
  icons: { save: string; camera: string },
) {
  const items: Card[] = route.map((p) => ({
    name: p.name,
    code: p.code,
    img: journal.album.get(p.code),
  }));
  if (last) items.unshift({ name: "最近随拍", code: "", img: last });
  const complete = journal.album.size === route.length;
  const scroller = root.closest("dialog")!;
  const grid = document.createElement("div");
  const download = (name: string, img: Photo) =>
    `<a class="download" aria-label="保存${name}" download="XMUM-${name}.jpg" href="${img.src}">${icons.save}</a>`;
  grid.innerHTML = `<p class="hint">${complete ? "七处风景已集齐。" : "在取景点对准地标拍照，点击地名可直接前往。"}点照片看全图，点下载图标保存。${last ? "随拍只临时保留最近一张，请及时下载。" : ""}</p>
    <div class="photos">${items
      .map(
        ({ name, code, img }, i) =>
          `<article>
        ${
          img
            ? `<div class="photo-frame">
          <button class="photo-preview" aria-label="查看${name}照片" data-image="${i}"><img alt="${name}" src="${img.src}" /></button>
          ${download(name, img)}</div>`
            : `<button data-place="${code}" class="missing" aria-label="前往${name}拍照">${icons.camera}</button>`
        }
        ${code ? `<button data-place="${code}">${name}　↗</button>` : `<span>${name}</span>`}
      </article>`,
      )
      .join("")}</div>`;
  root.replaceChildren(grid);
  for (const button of grid.querySelectorAll<HTMLButtonElement>("[data-image]")) {
    button.onclick = () => {
      const item = items[Number(button.dataset.image)]!;
      const img = item.img!;
      const old = scroller.scrollTop;
      root.innerHTML = `<section class="print">
      <div><button class="back">‹ 返回相册</button><strong>${item.name}</strong>${download(item.name, img)}</div>
      <img src="${img.src}" alt="${item.name} · ${img.evening ? "黄昏" : "白天"}" />
      </section>`;
      scroller.scrollTop = 0;
      const back = root.querySelector<HTMLButtonElement>(".back")!;
      back.focus({ preventScroll: true });
      back.onclick = () => {
        root.replaceChildren(grid);
        scroller.scrollTop = old;
        button.focus({ preventScroll: true });
      };
    };
  }
}
