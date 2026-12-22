import { imageBytes, imageEdge, imageLimit } from "../../../../backend-service/issue-types";
import { viewImages } from "../../shared/issue-gallery";

const originalLimit = 20 * 1024 * 1024;
async function reducePhoto(file: File) {
  if (!file.size || file.size > originalLimit) throw Error("每张原图请控制在 20 MB 以内");
  if (file.type && !/^image\/(png|jpeg|webp|avif|heic|heif|gif|bmp|x-png)$/i.test(file.type))
    throw Error("请选择照片或截图，推荐 JPG、PNG 或 WebP");
  const input = new Image();
  const canvas = document.createElement("canvas");
  const url = URL.createObjectURL(file);
  try {
    input.src = url;
    await input.decode().catch(() => {
      throw Error("这张图片无法打开，请改用 JPG、PNG 或 WebP");
    });
    const w = input.naturalWidth,
      h = input.naturalHeight;
    if (!w || !h || w * h > 64_000_000) throw Error("图片分辨率过高，请先缩小");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw Error("暂时无法处理图片");
    // Re-rasterize on the device. Avoid sending the original name, EXIF,
    // GPS or orientation, and never keep more than one original decoded here.
    for (const [edge, quality] of [
      [imageEdge, 0.91],
      [imageEdge, 0.78],
      [1536, 0.77],
      [1152, 0.72],
      [896, 0.68],
    ] as const) {
      const scale = Math.min(1, edge / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(input, 0, 0, canvas.width, canvas.height);
      const photo = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (photo?.size && photo.size <= imageBytes) return photo;
    }
    throw Error("图片太大，请裁剪后重试");
  } finally {
    URL.revokeObjectURL(url);
    input.removeAttribute("src");
    canvas.width = canvas.height = 0;
  }
}

export function bindPhotos(
  form: HTMLFormElement,
  submit: HTMLButtonElement,
  warn: (s: string) => void,
) {
  const add = form.querySelector<HTMLButtonElement>("#issueAdd")!;
  const input = form.querySelector<HTMLInputElement>("#issueImages")!;
  const count = form.querySelector<HTMLElement>("#issueImageCount")!;
  const previews = form.querySelector<HTMLElement>("#issuePreviews")!;
  const photos: { url: string; data: Blob }[] = [];
  let preparing = false,
    sending = false;
  function lock() {
    submit.disabled = preparing || sending;
    input.disabled = add.disabled = submit.disabled || photos.length >= imageLimit;
    for (const el of previews.querySelectorAll("button")) el.disabled = submit.disabled;
    count.textContent = preparing ? "处理中…" : photos.length + " / " + imageLimit;
  }
  function draw() {
    previews.replaceChildren();
    previews.hidden = !photos.length;
    photos.forEach(({ url }, i) => {
      const tile = document.createElement("div");
      const view = document.createElement("button");
      const remove = document.createElement("button");
      view.type = remove.type = "button";
      view.setAttribute("aria-label", "预览第 " + (i + 1) + " 张图片");
      const img = document.createElement("img");
      img.alt = "";
      img.src = url;
      view.append(img);
      view.onclick = () =>
        viewImages(
          photos.map((photo) => photo.url),
          i,
        );
      remove.setAttribute("aria-label", "移除第 " + (i + 1) + " 张图片");
      remove.textContent = "×";
      remove.onclick = () => {
        URL.revokeObjectURL(url);
        photos.splice(i, 1);
        draw();
        add.focus({ preventScroll: true });
      };
      tile.append(view, remove);
      previews.append(tile);
    });
    lock();
  }
  async function select(files: File[]) {
    if (preparing || sending || !files.length) return;
    preparing = true;
    lock();
    let error = "";
    try {
      for (const file of files) {
        if (photos.length >= imageLimit) {
          error = "最多添加 " + imageLimit + " 张图片，其余图片未添加";
          break;
        }
        try {
          const data = await reducePhoto(file);
          photos.push({ data, url: URL.createObjectURL(data) });
        } catch (cause) {
          error = cause instanceof Error ? cause.message : "图片处理失败，请换一张";
        }
      }
    } finally {
      preparing = false;
      draw();
    }
    if (error) warn(error);
  }
  add.onclick = () => input.click();
  input.onchange = () => {
    const files = Array.from(input.files ?? []);
    input.value = "";
    void select(files);
  };
  form.onpaste = (e) => {
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.length) {
      e.preventDefault();
      void select(files);
    }
  };
  form.ondragover = (e) => {
    if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
  };
  form.ondrop = (e) => {
    if (e.dataTransfer?.files.length) {
      e.preventDefault();
      void select(Array.from(e.dataTransfer.files));
    }
  };
  draw();
  return {
    get key() {
      return photos.map((p) => p.url);
    },
    get count() {
      return photos.length;
    },
    set busy(value: boolean) {
      sending = value;
      lock();
    },
    formData(fields: Record<string, string>) {
      const body = new FormData();
      for (const [k, v] of Object.entries(fields)) body.set(k, v);
      photos.forEach(({ data }, i) => body.append("images", data, "photo-" + (i + 1) + ".jpg"));
      return body;
    },
    clear() {
      for (const { url } of photos) URL.revokeObjectURL(url);
      photos.length = 0;
      draw();
    },
  };
}
