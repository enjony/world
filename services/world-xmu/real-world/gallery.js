(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const records = window.reviews;
  if (!Array.isArray(records) || !records.length) {
    $("empty").hidden = true;
    $("browse").hidden = true;
    return;
  }

  const scenes = new Map();
  const passed = (row) => row.result === "通过";
  const pad = (n) => String(n).padStart(2, "0");
  const label = (id, value) => {
    $(id).textContent = value;
  };
  const create = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const link = (id, address, local) => {
    const a = $(id);
    a.hidden = true;
    a.removeAttribute("href");
    if (!address) return;
    try {
      const url = new URL(address, location.href);
      if (local ? url.protocol !== location.protocol : !["http:", "https:"].includes(url.protocol))
        return;
      a.href = url.href;
      a.hidden = false;
    } catch {
      // Keep the local pair usable if a source address is incomplete.
    }
  };
  for (const row of records) {
    if (!scenes.has(row.scene)) scenes.set(row.scene, []);
    scenes.get(row.scene).push(row);
  }
  const totals = $("totals");
  totals.append(create("b", scenes.size), "处场景　", create("b", records.length), "组对照");
  $("content").hidden = false;

  let current;
  let filtered = records;
  let mode = matchMedia("(max-width:740px)").matches ? "wipe" : "pair";
  const sceneTiles = new Map();
  const frame = $("frame");
  const modal = $("zoom");

  function percentage() {
    const amount = $("slider").value + "%";
    frame.style.setProperty("--cut", amount);
    $("slider").setAttribute("aria-valuetext", "实拍照片显示 " + amount);
    // Keep the captions on their own side of the divider on narrow screens.
    const cut = (frame.clientWidth * Number($("slider").value)) / 100;
    $("actual").style.visibility =
      mode === "wipe" && cut < $("actual").offsetWidth + 16 ? "hidden" : "";
    $("rendered").style.visibility =
      mode === "wipe" && frame.clientWidth - cut < $("rendered").offsetWidth + 16 ? "hidden" : "";
  }
  function switchMode(next) {
    mode = next;
    frame.classList.toggle("overlay", next === "wipe");
    $("wipe").setAttribute("aria-pressed", String(next === "wipe"));
    $("pair").setAttribute("aria-pressed", String(next === "pair"));
    percentage();
    label(
      "tip",
      next === "wipe"
        ? "拖动分隔线对照细节　·　← → 切换机位"
        : "← → 切换机位　·　按 S 切换对照方式",
    );
  }
  $("wipe").onclick = () => switchMode("wipe");
  $("pair").onclick = () => switchMode("pair");
  $("slider").oninput = percentage;
  $("slider").onchange = () => {
    if ($("slider").matches(":focus:not(:focus-visible)")) $("slider").blur();
  };
  new ResizeObserver(percentage).observe(frame);
  switchMode(mode);

  function loadImage(id, file, text) {
    const img = $(id);
    img.alt = text;
    if (img.getAttribute("src") === file && img.naturalWidth) return;
    img.parentElement.classList.remove("empty");
    img.style.visibility = "hidden";
    img.onerror = () => img.parentElement.classList.add("empty");
    img.onload = () => {
      img.style.visibility = "";
      img.parentElement.classList.remove("empty");
    };
    img.src = file;
  }

  function thumbnails(group) {
    const film = $("film");
    const buttons = group.map((row, i) => {
      const b = create("button");
      b.setAttribute("aria-label", "机位 " + (i + 1) + "，" + row.view);
      b.title = row.view;
      const img = new Image();
      img.alt = "";
      img.src = row.file;
      b.append(img, create("span", pad(i + 1)));
      b.onclick = () => show(row);
      return b;
    });
    film.replaceChildren(...buttons);
  }
  function show(row, remember = true) {
    const previous = current;
    current = row;
    const group = scenes.get(row.scene);
    const index = group.indexOf(row);
    const camera = row.camera || [];
    if (row.scene !== previous?.scene) {
      thumbnails(group);
      sceneTiles.get(previous?.scene)?.removeAttribute("aria-current");
      sceneTiles.get(row.scene)?.setAttribute("aria-current", "true");
    }
    label("title", row.scene);
    label("counter", "机位 " + pad(index + 1) + " / " + pad(group.length));
    label("description", row.view);
    document.title = row.scene + " · " + pad(index + 1) + " ｜ 厦门大学实景对照图册";
    frame.style.setProperty("--ratio", row.width / row.height);
    loadImage("original", row.file, row.scene + "实拍，" + row.view);
    loadImage("game", row.render, row.scene + "游戏截图，" + row.view);
    const film = $("film");
    for (const [i, b] of Array.from(film.children).entries()) {
      b.setAttribute("aria-current", String(i === index));
      if (i === index) {
        const delta = b.getBoundingClientRect().left - film.getBoundingClientRect().left;
        if (delta < 2 || delta + b.offsetWidth > film.clientWidth - 2)
          film.scrollLeft += delta + b.offsetWidth / 2 - film.clientWidth / 2;
      }
    }
    label("decision", (row.result || "未验收") + " · 目标 " + row.target);
    $("decision").classList.toggle("pass", passed(row));
    label("score", Number.isFinite(row.ssim) ? "SSIM " + row.ssim.toFixed(3) : "");
    label("note", row.note || "暂无补充说明");
    label("light", row.light || "实拍光照未记录");
    label("mode", ["晴天", "日落", "夜景", "阴天"][camera[7]] || "未记录");
    label("lens", camera.length >= 7 ? "垂直视角 " + camera[6] + "°" : "");
    const vector = (start) =>
      camera.length >= 6 ? "(" + camera.slice(start, start + 3).join(", ") + ") m" : "—";
    label("eye", vector(0));
    label("aim", vector(3));
    label("credit", [row.author, row.date].filter(Boolean).join(" · "));
    label("dimensions", row.width + " × " + row.height);
    const rights = $("rights");
    const license = row.license || "";
    const cc = license.match(
      /CC BY(-SA)? (\d\.\d)(?: https:\/\/creativecommons\.org\/licenses\/[a-z-]+\/[\d.]+\/)?/i,
    );
    if (cc) {
      const url = create("a", "CC BY" + (cc[1] || "") + " " + cc[2]);
      url.href =
        "https://creativecommons.org/licenses/by" + (cc[1] || "").toLowerCase() + "/" + cc[2] + "/";
      url.target = "_blank";
      url.rel = "noopener noreferrer";
      rights.replaceChildren(
        license.slice(0, cc.index),
        url,
        license.slice(cc.index + cc[0].length),
      );
    } else rights.textContent = license;
    link("source", row.source || row.url, false);
    link("openPhoto", row.file, true);
    link("openGame", row.render, true);
    if (remember) {
      const hash = "#" + encodeURIComponent(row.key);
      if (location.hash !== hash) {
        try {
          history.replaceState(null, "", hash);
        } catch {
          location.hash = hash;
        }
      }
    }
  }
  function fromHash() {
    return records.find((row) => location.hash === "#" + encodeURIComponent(row.key));
  }
  window.addEventListener("hashchange", () => {
    const row = fromHash();
    if (row && row !== current) show(row, false);
  });
  function step(d) {
    const pool = filtered.includes(current) ? filtered : records;
    show(pool[(pool.indexOf(current) + d + pool.length) % pool.length]);
  }
  $("prev").onclick = () => step(-1);
  $("next").onclick = () => step(1);

  function goTop() {
    window.scrollTo(0, 0);
    $("title").tabIndex = -1;
    $("title").focus({ preventScroll: true });
  }
  function catalog() {
    const term = $("query").value.trim().toLocaleLowerCase();
    const filter = $("status").value;
    const tiles = [];
    sceneTiles.clear();
    filtered = records.filter(
      (row) =>
        (!term || row.scene.toLocaleLowerCase().includes(term)) &&
        (filter === "all" || passed(row) === (filter === "passed")),
    );
    const hits = new Set(filtered);
    for (const [scene, group] of scenes) {
      const first = group.find((row) => hits.has(row));
      if (!first) continue;
      const b = create("button", null, "tile");
      b.onclick = () => {
        show(first);
        goTop();
      };
      const img = new Image();
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = first.file;
      const totalPassed = group.filter(passed).length;
      b.append(
        img,
        create("strong", scene),
        create("span", group.length + " 个机位　·　" + totalPassed + " 个通过", "meta"),
      );
      const tag = create("span", "当前场景", "tag");
      tag.setAttribute("aria-hidden", "true");
      b.append(tag);
      if (scene === current?.scene) b.setAttribute("aria-current", "true");
      sceneTiles.set(scene, b);
      tiles.push(b);
    }
    $("tiles").replaceChildren(...tiles);
    label("count", tiles.length + " 处 · " + filtered.length + " 组对照");
    $("noScenes").hidden = Boolean(tiles.length);
  }
  $("browse").onclick = () => {
    $("library").scrollIntoView();
    $("query").focus({ preventScroll: true });
  };
  $("query").oninput = catalog;
  $("status").onchange = catalog;
  $("clear").onclick = () => {
    $("query").value = "";
    $("status").value = "all";
    catalog();
    $("query").focus();
  };
  $("back").onclick = goTop;

  function zoomAction(open) {
    const b = $("expand");
    b.title = open ? "退出放大（Esc）" : "放大对照";
    b.setAttribute("aria-label", open ? "退出放大" : "放大对照");
    b.querySelector("path").setAttribute(
      "d",
      open ? "M5 5l14 14M19 5 5 19" : "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5",
    );
    b.focus({ preventScroll: true });
  }
  let normalMode;
  $("expand").onclick = () => {
    if (modal.open) {
      modal.close();
      return;
    }
    normalMode = mode;
    modal.append($("review"));
    modal.showModal();
    switchMode("wipe");
    zoomAction(true);
  };
  modal.onclose = () => {
    $("normal").append($("review"));
    switchMode(normalMode);
    zoomAction(false);
  };
  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.target.matches("input,select,textarea")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
      if (!modal.open && $("review").getBoundingClientRect().bottom < 0) goTop();
    } else if (event.key.toLowerCase() === "s") switchMode(mode === "pair" ? "wipe" : "pair");
  });
  catalog();
  show(fromHash() || records[0], false);
})();
