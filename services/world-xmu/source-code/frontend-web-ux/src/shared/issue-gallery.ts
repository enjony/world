import "./issue-gallery.css";

// Used by both the unsent draft (local object URLs) and the public board.
// Keep just one large image decoded and return focus to the thumbnail on close.
export function viewImages(urls: string[], start: number) {
  const viewer = document.createElement("dialog");
  viewer.className = "issueGallery";
  viewer.setAttribute("aria-label", "查看反馈图片");
  const image = document.createElement("img");
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  const frame = document.createElement("div");
  frame.className = "galleryFrame";
  const bar = document.createElement("div");
  bar.className = "galleryBar";
  viewer.append(frame, bar);
  frame.append(image);
  function button(label: string, title: string, run: () => void) {
    const node = document.createElement("button");
    node.type = "button";
    node.setAttribute("aria-label", title);
    node.title = title;
    node.textContent = label;
    node.onclick = run;
    return node;
  }
  let index = start;
  const zoom = button("放大", "放大图片", () => {
    const large = frame.classList.toggle("zoomed");
    zoom.textContent = large ? "适应" : "放大";
    zoom.setAttribute("aria-label", large ? "适应屏幕" : "放大图片");
    zoom.title = zoom.getAttribute("aria-label")!;
    if (large) {
      frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
      frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
    }
  });
  const prev = button("‹", "上一张", () => show(index - 1));
  const next = button("›", "下一张", () => show(index + 1));
  const close = button("×", "关闭图片", () => viewer.close());
  prev.hidden = next.hidden = urls.length < 2;
  bar.append(prev, status, next, zoom, close);
  function show(i: number) {
    if (frame.classList.contains("zoomed")) zoom.click();
    index = (i + urls.length) % urls.length;
    status.textContent = index + 1 + " / " + urls.length;
    image.alt = "反馈图片 " + (index + 1);
    image.src = urls[index]!;
  }
  image.onerror = () => {
    status.textContent = "图片不可用";
  };
  image.onclick = () => zoom.click();
  viewer.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      show(index + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  let x = 0,
    y = 0;
  frame.ontouchstart = (e) => {
    x = e.touches.length === 1 ? e.touches[0]!.clientX : NaN;
    y = e.touches[0]!.clientY;
  };
  frame.ontouchend = (e) => {
    const end = e.changedTouches[0]!;
    const dx = end.clientX - x;
    if (
      !frame.classList.contains("zoomed") &&
      Math.abs(dx) > Math.max(50, Math.abs(end.clientY - y) * 1.5)
    )
      show(index + (dx < 0 ? 1 : -1));
  };
  viewer.onclick = (e) => {
    if (e.target === viewer || e.target === frame) viewer.close();
  };
  viewer.onclose = () => viewer.remove();
  document.body.append(viewer);
  show(start);
  viewer.showModal();
  close.focus({ preventScroll: true });
}
