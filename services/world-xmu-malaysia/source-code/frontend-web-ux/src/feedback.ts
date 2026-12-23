import css from "./feedback.css?inline";
import { panelStyles, svg } from "./hud";
import type { Explorer } from "./player";
import { nearby } from "./places";

panelStyles(css);
const types = {
  scene: "场景还原",
  controls: "操作体验",
  performance: "运行性能",
  idea: "功能建议",
  other: "其他",
};
export type FeedbackScene = { kmh: number; evening: boolean; capture: () => HTMLCanvasElement };
const photoLimit = 3;

// Rasterize locally before upload. Do not transmit the original name or EXIF.
async function photo(source: File | HTMLCanvasElement) {
  const surface = document.createElement("canvas");
  const context = surface.getContext("2d", { alpha: false });
  if (!context) throw Error("暂时无法处理图片");
  const image = source instanceof File ? new Image() : source;
  let url = "";
  try {
    if (source instanceof File && image instanceof HTMLImageElement) {
      if (
        source.size > 20 * 1024 * 1024 ||
        !/^image\/(jpeg|png|webp|heic|heif|avif)$/.test(source.type)
      )
        throw Error("请选择 20 MB 以内的照片或截图");
      image.src = url = URL.createObjectURL(source);
      await image.decode().catch(() => {
        throw Error("图片无法打开，请改用 JPG 或 PNG");
      });
    }
    const w = image.width,
      h = image.height;
    if (!w || !h || w * h > 64_000_000) throw Error("请先缩小图片");
    for (const [edge, quality] of [
      [1280, 0.86],
      [1080, 0.78],
      [864, 0.68],
      [640, 0.6],
    ] as const) {
      const scale = Math.min(1, edge / Math.max(w, h));
      surface.width = Math.max(1, Math.round(w * scale));
      surface.height = Math.max(1, Math.round(h * scale));
      context.fillStyle = "white";
      context.fillRect(0, 0, surface.width, surface.height);
      context.drawImage(image, 0, 0, surface.width, surface.height);
      const file = await new Promise<Blob | null>((done) =>
        surface.toBlob(done, "image/jpeg", quality),
      );
      if (file?.size && file.size <= 256 * 1024) return file;
    }
    throw Error("图片太大，请裁剪后重试");
  } finally {
    if (url) URL.revokeObjectURL(url);
    surface.width = surface.height = 0;
  }
}

function editor() {
  const root = document.createElement("div");
  root.className = "feedback-editor";
  root.innerHTML = `
   <div id="feedback-fields">
    <button id="feedback-fold">完成输入</button>
    <fieldset><legend>反馈类型</legend>
      <div class="feedback-types">${Object.entries(types)
        .map(
          ([key, label]) =>
            `<label><input type="radio" name="category" value="${key}" ${key === "scene" ? "checked" : ""}/><span>${label}</span></label>`,
        )
        .join("")}</div>
    </fieldset>
    <div class="feedback-heading"><label for="feedback-note">问题或建议</label><span id="feedback-count">0 / 800</span></div>
    <textarea id="feedback-note" maxlength="800" rows="4" placeholder="例如，骑车经过双湖步桥时，前轮卡在了台阶上。" aria-describedby="feedback-message"></textarea>
    <div class="feedback-extras">
     <button id="capture-feedback">${svg("camera")}截取画面</button>
     <button id="add-feedback" aria-label="添加图片，最多 3 张">${svg("plus")}图片 <span>0/3</span></button>
     <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" id="feedback-files" hidden/>
     <input id="feedback-name" type="text" maxlength="32" placeholder="昵称（选填）" aria-label="昵称（选填）" autocomplete="off"/>
    </div>
    <div id="feedback-images" hidden></div>
    <label class="feedback-location"><input id="attach-location" type="checkbox" checked/>附上游戏地点与状态</label>
    <p id="feedback-context"></p>
    <p class="feedback-privacy">仅主动提交后，分校维护者才能看到反馈。请勿包含个人隐私。</p>
    <p id="feedback-message" role="status" hidden></p>
    <textarea id="feedback-copy" aria-label="反馈全文" rows="3" readonly hidden></textarea>
    <div class="feedback-actions">
     <button id="copy-feedback" disabled>复制反馈</button>
     <button id="submit-feedback" disabled>提交反馈</button>
    </div>
   </div>
   <section id="feedback-sent" hidden>
    ${svg("check")}<h3 tabindex="-1"></h3>
    <p>谢谢你帮助我们改进马来西亚分校漫游。</p>
    <button class="continue" data-action="resume">继续漫游</button>
   </section>`;
  const find = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.querySelector<T>("#" + id)!;
  const note = find<HTMLTextAreaElement>("feedback-note"),
    author = find<HTMLInputElement>("feedback-name"),
    attach = find<HTMLInputElement>("attach-location"),
    files = find<HTMLInputElement>("feedback-files"),
    add = find<HTMLButtonElement>("add-feedback"),
    capture = find<HTMLButtonElement>("capture-feedback"),
    copy = find<HTMLButtonElement>("copy-feedback"),
    submit = find<HTMLButtonElement>("submit-feedback"),
    context = find("feedback-context"),
    message = find("feedback-message"),
    fallback = find<HTMLTextAreaElement>("feedback-copy"),
    previews = find("feedback-images"),
    sent = find("feedback-sent");
  let copied = false,
    busy = false,
    retry: { key: string; receipt: string } | undefined,
    pending = false;
  let pictures: { data: Blob; url: string }[] = [];
  function say(text: string, error = false) {
    message.hidden = !text;
    message.textContent = text;
    message.classList.toggle("error", error);
    if (error && root.isConnected) message.scrollIntoView({ block: "nearest" });
  }
  function sync() {
    copy.disabled = busy || !note.value.trim();
    submit.disabled = copy.disabled;
    capture.disabled = files.disabled = add.disabled = busy || pictures.length >= photoLimit;
    add.querySelector("span")!.textContent = pictures.length + "/" + photoLimit;
    note.readOnly =
      author.readOnly =
      attach.disabled =
      root.querySelector("fieldset")!.disabled =
        busy;
    for (const button of previews.querySelectorAll("button")) button.disabled = busy;
    context.hidden = !attach.checked;
    find("feedback-count").textContent = note.value.length + " / 800";
  }
  function changed() {
    copied = false;
    fallback.hidden = true;
    note.removeAttribute("aria-invalid");
    say("");
    sync();
  }
  root.oninput = changed;
  // In landscape Safari, the keyboard may leave just one line visible.
  // Keep the active field and the Done button inside that visible strip.
  function fitKeyboard(dialog: HTMLDialogElement) {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      const active = document.activeElement;
      const typing = active === note || active === author;
      const compact =
        viewport.scale <= 1.01 &&
        viewport.height < 260 &&
        (innerHeight - viewport.height > 70 || innerHeight < 260) &&
        (typing || !!root.dataset.editing) &&
        sent.hidden;
      if (!compact) {
        delete root.dataset.editing;
        dialog.style.removeProperty("--editor-top");
        dialog.style.removeProperty("--editor-height");
        return;
      }
      if (typing) root.dataset.editing = active === note ? "note" : "name";
      dialog.style.setProperty("--editor-top", viewport.offsetTop + "px");
      dialog.style.setProperty("--editor-height", Math.floor(viewport.height) + "px");
      dialog.scrollTop = 0;
    };
    const controller = new AbortController();
    const options = { signal: controller.signal };
    for (const event of ["resize", "scroll"]) viewport.addEventListener(event, fit, options);
    note.addEventListener("focus", fit, options);
    author.addEventListener("focus", fit, options);
    find("feedback-fold").onclick = () => {
      note.blur();
      author.blur();
      delete root.dataset.editing;
      fit();
    };
    dialog.addEventListener(
      "close",
      () => {
        controller.abort();
        delete root.dataset.editing;
        dialog.style.removeProperty("--editor-top");
        dialog.style.removeProperty("--editor-height");
      },
      { once: true },
    );
    fit();
  }
  function draw() {
    previews.replaceChildren();
    previews.hidden = !pictures.length;
    pictures.forEach((p, i) => {
      const tile = document.createElement("button");
      tile.setAttribute("aria-label", "移除图片 " + (i + 1));
      const img = new Image();
      img.src = p.url;
      img.alt = "";
      const x = document.createElement("span");
      x.textContent = "×";
      tile.append(img, x);
      tile.onclick = () => {
        URL.revokeObjectURL(p.url);
        pictures.splice(i, 1);
        draw();
        changed();
      };
      previews.append(tile);
    });
  }
  async function insert(inputs: (File | HTMLCanvasElement)[]) {
    if (busy || !inputs.length) return;
    if (inputs.length + pictures.length > photoLimit)
      return say("最多添加 3 张图片，已保留原图。", true);
    busy = true;
    sync();
    say("正在处理图片…");
    try {
      for (const source of inputs) {
        const data = await photo(source);
        pictures.push({ data, url: URL.createObjectURL(data) });
        draw();
        changed();
      }
    } catch (e) {
      say(e instanceof Error ? e.message : "图片处理失败，请重新选择", true);
    } finally {
      busy = false;
      sync();
    }
  }
  add.onclick = () => files.click();
  files.onchange = () => {
    void insert(Array.from(files.files ?? []));
    files.value = "";
  };
  const report = () => ({
    category: root.querySelector<HTMLInputElement>("input[name=category]:checked")!
      .value as keyof typeof types,
    name: author.value.trim(),
    message: note.value.trim(),
    scene: attach.checked ? (context.textContent ?? "") : "",
  });
  copy.onclick = async () => {
    const data = report();
    const text =
      ["厦门大学马来西亚分校", types[data.category], data.name, data.scene]
        .filter(Boolean)
        .join(" · ") +
      "\n" +
      data.message;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      say("已复制文字，可粘贴给维护者。");
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      fallback.select();
      say("请手动复制下方反馈文本。");
    }
  };
  submit.onclick = async () => {
    const data = report();
    if (busy) return;
    if (data.message.length < 2 || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(data.message)) {
      note.setAttribute("aria-invalid", "true");
      note.focus();
      return say("请至少写两个字，说明遇到的问题或建议。", true);
    }
    busy = true;
    copied = false;
    sync();
    say("");
    submit.textContent = "提交中…";
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), pictures.length ? 45000 : 12000);
    try {
      // Keep the same receipt if the acknowledgement was lost.
      const key = JSON.stringify([data, pictures.map((p) => p.url)]);
      if (retry?.key !== key) retry = { key, receipt: crypto.randomUUID() };
      const body = new FormData();
      for (const [key, value] of Object.entries({ ...data, receipt: retry.receipt }))
        body.set(key, value);
      for (const p of pictures) body.append("images", p.data, "scene.jpg");
      const response = await fetch("/api/submit_issue", {
        method: "POST",
        body,
        credentials: "omit",
        referrerPolicy: "origin",
        signal: controller.signal,
      });
      if (response.status === 413) return say("图片过大，请减少数量后重试。", true);
      if (response.status === 429) return say("提交较频繁，请稍后重试。内容已保留。", true);
      const reply = await response.json();
      if (!response.ok) {
        if (response.status === 409) retry = undefined;
        return say(reply.error || "暂时无法提交，请稍后重试。", true);
      }
      const id = reply.issue?.id;
      if (!Number.isSafeInteger(id) || id < 1) throw Error("Missing receipt");
      for (const p of pictures) URL.revokeObjectURL(p.url);
      pictures = [];
      find("feedback-fields").hidden = true;
      sent.hidden = false;
      const title = sent.querySelector("h3")!;
      title.textContent = "反馈已提交 #" + id;
      pending = !root.isConnected;
      if (!pending) title.focus();
    } catch {
      say("暂时无法确认提交结果，内容已保留。请检查网络后重试。", true);
    } finally {
      clearTimeout(timer);
      busy = false;
      submit.textContent = "提交反馈";
      sync();
    }
  };
  return {
    get retain() {
      return busy || pending || (sent.hidden && (pictures.length > 0 || (!!note.value && !copied)));
    },
    open(contents: HTMLElement, player: Explorer, info: FeedbackScene) {
      if (!context.textContent) {
        const place = document.getElementById("location")?.textContent || nearby(player).name;
        const mode = { walk: "步行", bike: "骑行", fly: "飞行" }[player.ride];
        context.textContent = [
          place,
          mode,
          player.thirdPerson ? "第三人称" : "第一人称",
          info.evening ? "黄昏" : "白天",
          info.kmh + " km/h",
          "校园坐标 (" + player.x.toFixed(1) + ", " + player.z.toFixed(1) + ")",
          "高度 " + player.height.toFixed(1) + " m",
        ].join(" · ");
      }
      capture.onclick = () => {
        try {
          void insert([info.capture()]);
        } catch {
          say("画面截取失败，可选择本机图片。", true);
        }
      };
      contents.replaceChildren(root);
      const dialog = contents.closest("dialog")!;
      dialog.scrollTop = 0;
      fitKeyboard(dialog);
      sync();
      if (pending) {
        pending = false;
        sent.querySelector("h3")!.focus();
      } else if (!matchMedia("(pointer: coarse)").matches) note.focus({ preventScroll: true });
    },
  };
}

// Drafts never enter the game's saves. Reopening the dialog retains the
// scene of the original report, including after an uncertain submission.
let draft: ReturnType<typeof editor> | undefined;
export function openFeedback(contents: HTMLElement, player: Explorer, scene: FeedbackScene) {
  if (!draft?.retain) draft = editor();
  draft.open(contents, player, scene);
}
