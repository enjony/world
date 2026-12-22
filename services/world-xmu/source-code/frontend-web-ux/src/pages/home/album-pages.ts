import { subject, places, vignette } from "./album-art";
import { moment, type Place } from "./album-lens";
import { photoImage, type Print } from "./album-prints";

// Print data stays on image elements. Only authored place names, illustrations,
// captions and the order of the three photos appear in these templates.
const back = '<button data-back aria-label="返回相册">‹ 相册</button>';
const close = '<button data-leave aria-label="返回漫游">×</button>';
const band = '<span class="rollBand" aria-hidden="true"></span>';
const stamp = `<svg viewBox="0 0 46 46" aria-hidden="true" class="rollStamp" fill="none"
  stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="23" cy="23" r="21"/><circle cx="23" cy="23" r="18" stroke-dasharray="1 2.5"/>
  <path d="m10 21 13-9 13 9-13 9zM15 25v5q8 6 16 0v-5m3-2v7"/><circle cx="34" cy="31" r="1"/></svg>`;

export function indexPage(root: HTMLDialogElement, prints: Print[], stored: boolean) {
  const last = prints.at(-1);
  const full = prints.length === 3;
  root.innerHTML = `${band}
    <div class="rollPage">
      <div class="rollHead">${stamp}<div><small>厦大漫游　/　毕业留影</small>
        <h2>最后三张</h2></div>${close}</div>
      <div class="rollNote">
        <b>${full ? "阿禾的回信" : "阿禾留了一张字条"}</b>
        <p>${last && full ? moment[last.kind].ending : "胶卷还剩三张。陪我去湖边、白城和校门口拍几张吧。先去哪儿，你来挑。"}</p>
      </div>
      <div class="rollRow">
      ${places
        .map((place) => {
          const p = prints.find((photo) => photo.place === place);
          const number = p ? "0" + (prints.indexOf(p) + 1) : "＋";
          return `<button data-place="${place}" aria-label="${p ? "查看" : "拍摄"}${subject[place].title}">
          <span class="rollPicture">${p ? "" : vignette(place)}<b>${number}</b></span>
          <span class="rollCaption"><strong>${subject[place].title}</strong>
          <span>${p ? moment[p.kind].title : subject[place].noun}</span></span>
          <span class="rollArrow" aria-hidden="true">›</span></button>`;
        })
        .join("")}
      </div>
      <div class="rollFoot"><b>${prints.length} / 3</b>
      <span role="status">${stored ? (full ? "最后留的照片决定结尾，可重拍。" : "照片只保存在本机浏览器，可随时重拍。") : "无法写入本机相册，离开前请下载照片。"}</span>
      ${full ? '<button data-letter class="rollPrimary">读回信</button>' : "<button data-leave>返回漫游</button>"}
      </div>
    </div>`;
  for (const photo of prints)
    root.querySelector(`[data-place="${photo.place}"] .rollPicture`)!.prepend(photoImage(photo));
}

export function printPage(
  root: HTMLDialogElement,
  photo: Print,
  draft: boolean,
  existing: boolean,
) {
  const entry = moment[photo.kind];
  root.innerHTML = `${band}<div class="rollPage">
    <div class="rollHead">${back}<strong>${subject[photo.place].title}　/　${photo.amber ? "日落" : "晴天"}</strong>${close}</div>
    <div class="rollProof">
      <div class="rollPaper"></div>
      <div class="rollQuote"><small>${draft ? "快门已按下" : "已收入相册"}</small>
        <h2>${entry.title}</h2><p>${entry.reply}</p><b>— 阿禾</b>
        ${draft && existing ? "<small>留这张会替换原照，成为回信的最后一张。</small>" : ""}
      </div>
    </div>
    <div class="rollFoot">
      <button data-retry>重拍</button>
      <button data-download>下载照片</button>
      ${draft ? '<button data-keep class="rollPrimary">留这张</button>' : '<button data-back class="rollPrimary">回相册</button>'}
    </div>
  </div>`;
  root.querySelector(".rollPaper")!.append(photoImage(photo));
}

export function letterPage(root: HTMLDialogElement, prints: Print[]) {
  root.innerHTML = `${band}<div class="rollPage">
    <div class="rollHead">${back}<h2>阿禾的回信</h2>${close}</div>
    <div class="rollLetter">
      ${prints
        .map(
          (p, i) => `<div>
        <div><small>0${i + 1}　${subject[p.place].title} · ${moment[p.kind].title}</small>
        <p>${moment[p.kind].reply}</p></div></div>`,
        )
        .join("")}
    </div>
    <p class="rollEnd">${moment[prints[2]!.kind].ending}</p>
    <div class="rollFoot">
      <span role="status">毕业快乐！　阿禾</span>
      <button data-save-letter class="rollPrimary" disabled>正在冲印…</button>
    </div>
  </div>`;
  root.querySelectorAll(".rollLetter > div").forEach((el, i) => el.prepend(photoImage(prints[i]!)));
}

export function viewfinder(place: Place) {
  return `<div class="rollPan"></div>
  <div class="rollCameraHead">${back}
    <strong>${subject[place].title}</strong>
    <button data-light aria-label="切换光照"></button></div>
  <div class="rollFilm">
    <div class="rollHint">${subject[place].hint}</div>
    <div class="rollMark"><i></i><i></i><i></i><i></i></div>
    <div class="rollMeter" role="status" aria-live="polite"></div>
  </div>
  <div class="rollZoom">
    <label for="rollScale">1.0×</label>
    <input type="range" id="rollScale" aria-label="变焦" min="0.72" max="2.35" step="0.01" value="1">
    <button data-reset title="复位镜头 (R)">复位</button>
  </div>
  <div class="rollBottom">
    <button data-act title="互动 (E)"></button>
    <button data-snap aria-label="拍照" title="拍照 (空格)"><span></span></button>
    <button data-slow aria-pressed="false">慢动作</button>
  </div>`;
}
