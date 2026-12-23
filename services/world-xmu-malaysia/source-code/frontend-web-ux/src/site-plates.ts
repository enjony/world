import { downloads, type Resource } from "./downloads";
import { panelStyles } from "./hud";
import type { Place } from "./places";
import css from "./site-plates.css?inline";

const sheets = import.meta.glob<Resource>("../../../models/sepang/{study,detail}/*.webp", {
  eager: true,
  import: "default",
  query: "?url&campus",
});
const library = new Map(
  Object.entries(sheets).map(([path, asset]) => [
    path.replace(/^.*\/sepang\/(study|detail)\/\d\d-(\w+)\.webp$/, "$1/$2"),
    asset,
  ]),
);
type Stage = "detail" | "study";
panelStyles(css);

export function showPlates(place: Place) {
  if (document.getElementById("site-plates")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "site-plates";
  dialog.setAttribute("aria-labelledby", "plate-title");
  dialog.innerHTML = `
    <header><div><small>XMUM　/　SEPANG</small><h2 id="plate-title"></h2></div>
      <button id="plate-close" aria-label="关闭三视图" autofocus>×</button></header>
    <div class="plate-paper" tabindex="0" role="region" aria-label="正立面、右立面和屋顶平面">
      <span role="status">正在载入三视图…</span>
      <button id="plate-retry" hidden>重试</button>
    </div>
    <footer><div role="group" aria-label="建模阶段">
       <button id="plate-study">白模</button><button id="plate-detail">精建</button>
    </div><button id="plate-zoom">放大</button><a id="plate-save" hidden>保存图纸</a></footer>`;
  const button = (name: string) => dialog.querySelector<HTMLButtonElement>("#plate-" + name)!;
  const paper = dialog.querySelector<HTMLElement>(".plate-paper")!;
  const message = dialog.querySelector<HTMLSpanElement>("[role=status]")!;
  const save = dialog.querySelector<HTMLAnchorElement>("#plate-save")!;
  const zoom = button("zoom");
  const retry = button("retry");
  const title = dialog.querySelector("h2")!;
  title.textContent = place.name + " · 三视图";
  let pending = 0,
    edition: Stage = "detail",
    objectURL = "";
  const clear = () => {
    paper.querySelector("img")?.remove();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = "";
    save.hidden = true;
    save.removeAttribute("href");
    zoom.disabled = true;
    retry.hidden = true;
  };
  async function render(stage: Stage) {
    const request = ++pending;
    edition = stage;
    button("study").setAttribute("aria-pressed", String(stage === "study"));
    button("detail").setAttribute("aria-pressed", String(stage === "detail"));
    message.hidden = false;
    message.textContent = "正在载入三视图…";
    const asset = library.get(stage + "/" + place.code);
    const pan = [paper.scrollLeft, paper.scrollTop] as const;
    clear();
    try {
      if (!asset) throw Error("Missing orthographic sheet");
      const { img, url } = await downloads.decode(asset, false, async (data) => {
        const img = new Image();
        img.alt =
          place.en + (stage === "study" ? " 白模" : " 精建") + " · 正立面、右立面与屋顶平面";
        const url = URL.createObjectURL(new Blob([data], { type: "image/webp" }));
        img.src = url;
        try {
          await img.decode();
          if (img.naturalWidth < 2500 || img.naturalHeight * 16 !== img.naturalWidth * 11)
            throw Error("Invalid elevations");
          return { img, url };
        } catch (e) {
          URL.revokeObjectURL(url);
          throw e;
        }
      });
      if (request !== pending || !dialog.open) {
        URL.revokeObjectURL(url);
        return;
      }
      objectURL = url;
      save.href = url;
      save.download = "XMUM-" + place.code + "-" + stage + ".webp";
      save.hidden = false;
      message.hidden = true;
      paper.append(img);
      zoom.disabled = false;
      if (paper.classList.contains("enlarged")) paper.scrollTo(...pan);
    } catch {
      if (request !== pending || !dialog.open) return;
      message.textContent = "暂时无法载入图纸";
      retry.hidden = false;
    }
  }
  zoom.onclick = () => {
    const enlarged = paper.classList.toggle("enlarged");
    zoom.textContent = enlarged ? "适应窗口" : "放大";
    if (enlarged) paper.scrollTo(0, 0);
  };
  retry.onclick = () => void render(edition);
  button("study").onclick = () => void render("study");
  button("detail").onclick = () => void render("detail");
  button("close").onclick = () => dialog.close();
  dialog.addEventListener("keydown", (e) => e.stopPropagation());
  dialog.addEventListener(
    "close",
    () => {
      pending++;
      clear();
      dialog.remove();
    },
    { once: true },
  );
  document.body.append(dialog);
  dialog.showModal();
  void render(edition);
}
