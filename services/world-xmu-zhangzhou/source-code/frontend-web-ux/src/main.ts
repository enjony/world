import { FrameLoop } from "./frame-loop";
import { trailStart } from "./lake-trail";
import { nearSports } from "./sports-sites";
import { act, Atlas, el } from "./atlas";
import { angle, clock, Journey, saveKey, stepTime } from "./journey";
import { controls } from "./input";
import { Navigation } from "./navigation";
import { origin, places, vicinity, placeFor } from "./places";
import { distance, mobileQuery, nearArcade } from "./survey";
import { icon, renderIcons } from "./icons";
import { createWorld } from "./world";
import { sounds } from "./sound";

const canvas = el<HTMLCanvasElement>("#scene");
const query = new URLSearchParams(location.search);
const observe = query.has("inspect");
const touch = matchMedia(mobileQuery).matches;
const small = query.get("quality") === "mobile" || (query.get("quality") !== "high" && touch);
const audio = sounds();
const game = el("#game"),
  tip = el("#tip"),
  toast = el("#toast");
const help = el<HTMLDialogElement>("#help"),
  postcard = el<HTMLDialogElement>("#postcard");
function failed(error: unknown) {
  console.error(error);
  el("#loading").hidden = false;
  el("#loading span").textContent = "场景载入失败，请检查 WebGL 2 支持或重新载入";
  act("retry").hidden = false;
  act("retry").onclick = () => location.reload();
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  failed("WebGL context lost");
});
async function start() {
  renderIcons();
  const frameRate = el<HTMLSelectElement>("#frame-rate");
  const rateKey = "world-xmu-zhangzhou:fps";
  try {
    if (localStorage.getItem(rateKey) === "60") frameRate.value = "60";
  } catch {
    /* Private browsing can restrict local storage. */
  }
  const loop = new FrameLoop(tick, frameRate.value === "60" ? 60 : 30);
  frameRate.onchange = () => {
    loop.rate = frameRate.value === "60" ? 60 : 30;
    try {
      localStorage.setItem(rateKey, frameRate.value);
    } catch {
      /* Keep this session's setting. */
    }
  };
  let ready = false,
    dirty = false,
    motionUntil = 0,
    reduced = false;
  function invalidate() {
    dirty = true;
    if (ready) loop.wake();
  }
  const world = await createWorld(canvas, small, undefined, undefined, invalidate);
  const nav = new Navigation(world.land, world.trees);
  const j = new Journey(nav, tell);
  const map = new Atlas(j, loop.wake);
  let walking = false;
  let restored = false,
    toastTimer: ReturnType<typeof setTimeout> | undefined,
    changed = true,
    opening = false,
    local = true;
  let elapsed = 0,
    lastStamp = "",
    lastSave = 0,
    startTime = performance.now();
  let lighting = 0,
    prev = 0,
    balance = 0,
    hudTime = 0;
  function tell(text: string, award = false) {
    if (award && j.sound) audio.award();
    toast.textContent = text;
    toast.classList.toggle("reward", award);
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
      updateTip(performance.now());
    }, 2700);
    tip.style.opacity = "0";
    changed = true;
  }
  function save() {
    if (!local) return;
    const value = j.serialize();
    if (value === lastStamp) return;
    try {
      localStorage.setItem(saveKey, value);
      lastStamp = value;
    } catch {
      local = false;
      tell("浏览器限制了本地存储，本次进度只在当前页面有效");
    }
  }
  try {
    restored = j.restore(localStorage.getItem(saveKey) ?? "");
  } catch {
    local = false;
  }
  function updateAddress(path = location.pathname) {
    history.replaceState(null, "", path + (query.size ? "?" + query : "") + location.hash);
  }
  const direct = placeFor(query.get("place"));
  if (direct) j.moveTo(direct);
  else if (query.get("tour") === "bridges") {
    if (j.trail === undefined) j.beginTrail();
    query.delete("tour");
    updateAddress();
  }
  if (query.get("time") === "dusk") j.dusk = true;
  lighting = Number(j.dusk);
  const input = controls(
    canvas,
    j,
    map,
    action,
    () => {
      if (j.sound) audio.wake();
    },
    () => {
      motionUntil = performance.now() + 150;
      invalidate();
    },
  );
  function resize() {
    world.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio));
    if (map.active) map.resize();
    invalidate();
    changed = true;
  }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pageshow", resize);
  function pause() {
    loop.stop();
    prev = balance = motionUntil = 0;
    save();
  }
  window.addEventListener("pagehide", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    else invalidate();
  });
  let bike: ReturnType<(typeof import("./bicycle"))["bicycle"]> | undefined;
  let preparingBike: Promise<void> | undefined;
  function prepareBike() {
    return (preparingBike ??= import("./bicycle")
      .then(({ bicycle }) => {
        bike = bicycle();
        world.scene.add(bike.root);
        invalidate();
      })
      .catch(() => {
        preparingBike = undefined;
        if (j.mode === "bike") {
          j.ride();
          tell("未能加载自行车，请稍后再试");
        }
      }));
  }
  function draw(postcard = false, moving = false) {
    if (bike) {
      bike.root.visible = j.mode === "bike" && !map.active && !postcard;
      if (bike.root.visible) bike.update(j);
    }
    if (observe) canvas.dataset.bicycle = String(!!bike?.root.visible);
    if (map.active) {
      if (map.dirty) {
        map.paint();
        world.draw(map.frame, 0, 0);
      }
      return;
    }
    const eye = j.eye;
    const fov = eye.fov;
    if (innerWidth < innerHeight) {
      const portrait = 1 - innerWidth / innerHeight;
      // Preserve enough horizontal field for both gate colonnades.
      const wide = 1 - Math.min(1, distance(eye, origin) / 14);
      eye.fov = Math.min(96, fov + portrait * (46 + 36 * wide));
    }
    world.draw(eye, elapsed, lighting, "scene", moving);
    eye.fov = fov;
  }
  function prefetch() {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const load = () => world.nearby(map.active);
        if ("requestIdleCallback" in window) window.requestIdleCallback(load, { timeout: 2000 });
        else setTimeout(load, 300);
      }),
    );
  }
  async function enterWalk(target = j.eye as { x: number; z: number }) {
    await Promise.all([
      world.prepareWalk(),
      j.mode === "bike" && target === j.eye ? prepareBike() : undefined,
      j.dusk ? world.prepareEvening() : undefined,
      distance(target, placeFor("lotus")!) < 232 ? world.preparePond() : undefined,
      nearArcade(target) ? world.prepareGallery() : undefined,
      nearSports(target) ? world.prepareSports() : undefined,
    ]);
    walking = true;
  }
  // Avoid flashing a loading notice on cached returns. Keep the previous
  // scene until the destination is ready, also when the network fails.
  async function switchScene(message: string, load: () => Promise<void>) {
    input.reset();
    opening = true;
    const notice = el("#transfer");
    const panel = map.active ? el("#atlas") : game;
    panel.inert = canvas.inert = true;
    panel.setAttribute("aria-busy", "true");
    const timer = setTimeout(() => {
      notice.textContent = message;
      notice.hidden = false;
    }, 180);
    try {
      await load();
    } finally {
      clearTimeout(timer);
      notice.hidden = true;
      panel.removeAttribute("aria-busy");
      panel.inert = canvas.inert = false;
      opening = false;
      input.reset();
      prev = balance = 0;
      invalidate();
    }
  }
  async function showMap() {
    try {
      await switchScene("正在载入校园地图", world.prepareMap);
      map.enter();
      draw();
      prefetch();
    } catch {
      tell("地图暂时无法载入，请稍后重试");
    }
  }
  function back() {
    input.reset();
    map.leave();
    prefetch();
    world.refresh();
    changed = true;
    prev = 0;
    // Return to a resumable walk. A stale sandbox or arrival parameter
    // must not force the old map/landmark when a visitor reloads mid-trip.
    if (
      /^\/campus/.test(location.pathname) ||
      query.get("mode") === "sandbox" ||
      query.has("place")
    ) {
      if (query.get("mode") === "sandbox") query.delete("mode");
      query.delete("place");
      updateAddress("/");
    }
    canvas.focus({ preventScroll: true });
  }
  function action(key: string, prepared = false) {
    if (opening) return;
    if (
      map.active &&
      !prepared &&
      (key === "visit" ||
        key === "trail" ||
        (!walking && ["map", "back", "race", "guide"].includes(key)))
    ) {
      const next = map.selected;
      const target =
        key === "visit" && next
          ? next
          : key === "race"
            ? origin
            : key === "trail"
              ? trailStart
              : j.eye;
      void switchScene("正在载入漫游场景", () => enterWalk(target)).then(
        () => {
          if (key !== "visit" || map.selected === next) action(key, true);
        },
        () => tell("漫游资源暂时未加载，请重试"),
      );
      return;
    }
    switch (key) {
      case "retry":
        location.reload();
        break;
      case "dismiss":
        postcard.close();
        help.close();
        break;
      case "map":
        if (map.active) back();
        else void showMap();
        break;
      case "back":
        back();
        break;
      case "list":
        map.directory();
        break;
      case "clear":
        map.select();
        break;
      case "zoomIn":
        map.zoom(1.55);
        break;
      case "zoomOut":
        map.zoom(1 / 1.55);
        break;
      case "overview":
        map.select();
        map.fit(true);
        break;
      case "center":
        map.select();
        map.center();
        break;
      case "guide": {
        const p = map.selected;
        if (!p || !("id" in p)) break;
        j.quit();
        j.goal = j.goal === p ? undefined : p;
        back();
        tell(j.goal ? "前往" + p.name : "已停止指路");
        break;
      }
      case "visit": {
        if (map.selected && j.moveTo(map.selected)) {
          back();
          tell(map.selected.name + " · 走几步收集纪念章");
          save();
        }
        break;
      }
      case "badSpot":
        tell("请选择校园内的路面");
        break;
      case "trail":
        j.beginTrail();
        back();
        save();
        break;
      case "race":
        j.start();
        back();
        break;
      case "quit":
        j.quit();
        save();
        break;
      case "help":
        input.reset();
        help.showModal();
        break;
      case "home":
        j.moveTo(origin);
        help.close();
        save();
        break;
      case "audio":
        j.sound = !j.sound;
        if (j.sound) {
          audio.wake();
          audio.award();
        }
        save();
        break;
      case "dusk":
        j.dusk = !j.dusk;
        if (j.dusk) void world.prepareEvening();
        save();
        break;
      case "straight":
        j.eye.pitch = 0.045;
        break;
      case "drag":
        tell("按住鼠标拖动即可环顾");
        break;
      case "ride":
        j.ride();
        if (j.mode === "bike") void prepareBike();
        break;
      case "fly":
        j.fly();
        break;
      case "photo": {
        input.reset();
        draw(true);
        const url = canvas.toDataURL("image/jpeg", 0.95);
        el<HTMLImageElement>("#postcard img").src = url;
        el<HTMLAnchorElement>("#download").href = url;
        el("#postcard span").textContent = vicinity(j.eye) + " · 漳州校区";
        postcard.showModal();
        break;
      }
    }
    changed = true;
    invalidate();
  }
  for (const d of [help, postcard]) {
    d.addEventListener("close", () => {
      prev = balance = 0;
      invalidate();
      canvas.focus({ preventScroll: true });
    });
    d.addEventListener("click", (e) => {
      if (
        e.target === d &&
        (e.clientX < d.offsetLeft ||
          e.clientX > d.offsetLeft + d.offsetWidth ||
          e.clientY < d.offsetTop ||
          e.clientY > d.offsetTop + d.offsetHeight)
      )
        d.close();
    });
  }
  let guide: import("./routes").Directions | undefined;
  let directions: Promise<void> | undefined;
  let priorMode = "",
    priorLight = -1;
  function hud(now: number) {
    // A read-only pose for route replay. The observer drives the same mouse,
    // touch and keyboard inputs as a visitor and cannot set a position.
    if (observe)
      canvas.dataset.pose = JSON.stringify([j.eye.x, j.feet, j.eye.z, j.eye.yaw, j.eye.pitch]);
    const next = j.next;
    if (j.race) el("#timing span").textContent = j.race.index + 1 + "/4  " + clock(j.race.time);
    if (j.trail !== undefined) {
      const timing = el("#timing span");
      const stage = "寻桥 " + j.bridgesVisited + "/6";
      if (timing.textContent !== stage) timing.textContent = stage;
    }
    if (next && walking) {
      if (!j.inAir && !directions) {
        directions = import("./routes")
          .then(({ Directions }) => {
            if (j.next) {
              guide = new Directions();
              loop.wake();
            } else directions = undefined;
          })
          .catch(() => {
            tell("步行路线暂不可用，箭头指向目的地");
          });
      }
      const route = guide?.update(j);
      const turn = route?.point ?? next;
      const heading = angle(Math.atan2(turn.x - j.eye.x, j.eye.z - turn.z) - j.eye.yaw);
      el("#waypoint i").style.transform = "rotate(" + heading + "rad)";
      const hint = route?.label ?? (j.inAir ? "直线" : "");
      const label = el("#waypoint span");
      const description =
        next.name +
        " · " +
        (hint ? hint + " " : "") +
        Math.round(route?.distance ?? distance(next, j.eye)) +
        " m";
      if (label.textContent !== description) label.textContent = description;
      map.route(route?.line);
    } else if (guide) {
      guide.clear();
      map.route(undefined);
      directions = undefined;
      guide = undefined;
    }
    if (!changed && now - hudTime < 160 && j.inMotion) return;
    hudTime = now;
    changed = false;
    if (priorMode !== j.mode) {
      priorMode = j.mode;
      document.body.classList.toggle("air", j.inAir);
      document.body.classList.toggle("cycling", j.mode === "bike");
      el('[data-action="fly"] span').textContent =
        j.mode === "landing" ? "复飞" : j.inAir ? "降落" : "飞行";
      el('[data-action="ride"] span').textContent = j.mode === "bike" ? "下车" : "骑行";
      act("ride").hidden = j.inAir;
      act("fly").setAttribute("aria-pressed", String(j.inAir));
      act("ride").setAttribute("aria-pressed", String(j.mode === "bike"));
    }
    if (priorLight !== Number(j.dusk)) {
      priorLight = Number(j.dusk);
      act("dusk").innerHTML = icon(j.dusk ? "moon" : "sun");
      act("dusk").setAttribute("aria-pressed", String(j.dusk));
    }
    el("#location").textContent = j.inAir
      ? "空中 · " + Math.round(j.altitude) + " m"
      : vicinity(j.eye);
    el("#collection span").textContent = j.stamps.size + " / " + places.length;
    el("#collection").setAttribute(
      "aria-label",
      "查看纪念章 " + j.stamps.size + " / " + places.length,
    );
    el('[data-action="audio"] span').textContent = j.sound ? "关闭声音" : "开启声音";
    el("#timing").hidden = !j.race && j.trail === undefined;
    const quit = act("quit");
    const exitText = j.trail !== undefined ? "结束寻桥" : "退出计时";
    if (quit.title !== exitText) {
      quit.title = exitText;
      quit.setAttribute("aria-label", exitText);
    }
    el("#waypoint").hidden = !next;
    game.classList.toggle("guiding", !!next);
    updateTip(now);
  }
  function updateTip(now: number) {
    const welcome =
      j.mode === "walk" && now - startTime < (restored ? 3200 : 9000) && !j.next && j.travelled < 2;
    tip.style.opacity = welcome && !map.active && toast.hidden ? "1" : "0";
  }
  tip.textContent = touch
    ? "左侧摇杆移动　滑动画面环顾"
    : "W A S D 移动　·　拖动环顾　·　Shift 加速";
  function tick(now: number): boolean {
    if (opening || help.open || postcard.open) {
      prev = balance = 0;
      if (changed) hud(now);
      return false;
    }
    const delta = prev ? Math.min((now - prev) * 0.001, 0.15) : stepTime;
    prev = now;
    let active = false;
    if (map.active) {
      if (map.dirty) draw();
    } else {
      const current = input.intent();
      const held = !!(current.forward || current.right || (j.inAir && current.up));
      const physics = held || j.inMotion;
      if (physics || j.race?.started) {
        balance += delta;
        while (balance >= stepTime) {
          j.tick(current);
          balance -= stepTime;
        }
        if (j.sound && j.mode === "walk") audio.walk(j.travelled);
      }
      const diff = Number(j.dusk) - lighting;
      if (diff) lighting += Math.sign(diff) * Math.min(Math.abs(diff), delta * 1.55);
      active = held || j.inMotion || lighting !== Number(j.dusk) || now < motionUntil;
      // Route planning and the stopwatch can run without submitting a new 3D frame.
      if (dirty || physics || active || reduced || diff) {
        elapsed += delta;
        reduced = active && loop.rate === 30;
        draw(false, reduced);
        if (!active || now - lastSave > 1600) {
          save();
          lastSave = now;
        }
      }
      dirty = false;
      active ||= !!j.race?.started;
    }
    hud(now);
    if (!active) prev = balance = 0;
    return active || !!guide?.pending || (map.active && map.dirty);
  }
  if (/^\/campus(?:\.html)?$/.test(location.pathname) || query.get("mode") === "sandbox") {
    await world.prepareMap();
    map.enter();
  } else {
    await enterWalk();
    game.hidden = false;
  }
  draw();
  startTime = performance.now();
  hud(startTime);
  el("#loading").hidden = true;
  performance.mark("zhangzhou-interactive");
  document.body.dataset.ready = "true";
  prefetch();
  ready = true;
  setTimeout(
    () => {
      tip.style.opacity = "0";
    },
    restored ? 3200 : 9000,
  );
  if (j.inMotion || (map.dirty && map.active) || guide?.pending) loop.wake();
  dirty = false;
}
start().catch(failed);
