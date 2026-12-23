import { readMassing } from "./massing";
import { FollowCamera, preference, remember, type Suit, type Viewpoint } from "./perspective";
import { radar } from "./radar";
import { byPlace } from "./campus/catalog";
import { FrameLoop } from "./frame-loop";
import { trailStart } from "./lake-trail";
import { nearSports } from "./sports-sites";
import { Atlas, cleanMapURL } from "./atlas";
import { act, el } from "./elements";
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
const directMap =
  /^\/(sky-view|campus(?:\.html)?)$/.test(location.pathname) || query.get("mode") === "sandbox";
const observe = query.has("inspect");
const touch = matchMedia(mobileQuery).matches;
const small = query.get("quality") === "mobile" || (query.get("quality") !== "high" && touch);
const audio = sounds();
const game = el("#game"),
  tip = el("#tip"),
  toast = el("#toast");
const help = el<HTMLDialogElement>("#help"),
  skyHelp = el<HTMLDialogElement>("#sky-help"),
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
    wasMoving = false;
  function invalidate() {
    dirty = true;
    if (ready) loop.wake();
  }
  const [world, initialMap, mass] = await Promise.all([
    createWorld(canvas, small, undefined, undefined, invalidate, !directMap),
    directMap ? import("./campus/model") : undefined,
    directMap && query.get("mode") !== "sandbox" ? readMassing().catch(() => undefined) : undefined,
  ]);
  const nav = new Navigation(world.land, world.trees);
  const j = new Journey(nav, tell);
  const map = new Atlas(j, loop.wake);
  let showRadar: ReturnType<typeof radar> | undefined;
  let closest = origin;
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
    if (!local || map.active) return;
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
  // A direct preview can coexist with a game in another tab. Returning
  // without moving must not overwrite that tab's newer position.
  if (directMap) lastStamp = j.serialize();
  function updateAddress(path = location.pathname) {
    history.replaceState(null, "", path + (query.size ? "?" + query : "") + location.hash);
  }
  const direct = placeFor(query.get("place"));
  if (!directMap && direct) j.moveTo(direct);
  else if (!directMap && query.get("tour") === "bridges") {
    if (j.trail === undefined) j.beginTrail();
    query.delete("tour");
    updateAddress();
  }
  if (!directMap && query.get("time") === "dusk") j.dusk = true;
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
    if (map.active) map.resize(true);
    invalidate();
    changed = true;
  }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pageshow", resize);
  function pause() {
    loop.stop();
    stopClock?.(performance.now());
    prev = balance = motionUntil = 0;
    save();
  }
  window.addEventListener("pagehide", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    else {
      invalidate();
      if (ready && walking && !map.active) prefetch();
    }
  });
  const follow = new FollowCamera();
  const clothes = el<HTMLSelectElement>("#suit");
  let suit = preference<Suit>("suit", "egret", "lanyu");
  clothes.value = suit;
  const requestedView = query.get("view");
  let viewpoint: Viewpoint =
    requestedView === "first" || requestedView === "third"
      ? requestedView
      : preference<Viewpoint>("perspective", "third", "first");
  function viewButton() {
    const first = viewpoint === "first";
    const button = act("view"),
      next = first ? "第三视角" : "第一视角";
    button.title = "切换到" + next + " (V)";
    button.setAttribute("aria-label", "切换到" + next);
    button.querySelector("i")!.innerHTML = icon(first ? "person" : "eye");
    button.querySelector("span")!.textContent = next;
    game.dataset.view = viewpoint;
  }
  viewButton();
  type Player = Awaited<ReturnType<typeof import("./traveller").loadSuit>>;
  let player: Player | undefined, activeSuit: Suit | undefined;
  let submitted = 0;
  const models = new Map<Suit, Promise<Player>>();
  async function preparePlayer() {
    if (viewpoint !== "third") return;
    const choice = suit;
    let request = models.get(choice);
    if (!request) {
      request = import("./traveller").then(({ loadSuit }) => loadSuit(choice));
      models.set(choice, request);
    }
    try {
      const loaded = await request;
      if (choice !== suit || loaded === player) return;
      player?.root.removeFromParent();
      player = loaded;
      activeSuit = choice;
      player.root.visible = false;
      world.scene.add(player.root);
      invalidate();
    } catch {
      models.delete(choice);
      if (choice !== suit || viewpoint !== "third") return;
      viewpoint = "first";
      viewButton();
      tell("人物加载失败，已切到第一视角。切回第三视角可重试");
      invalidate();
    }
  }
  clothes.onchange = () => {
    suit = clothes.value === "lanyu" ? "lanyu" : "egret";
    remember("suit", suit);
    if (!map.active) void preparePlayer();
  };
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
    const third = !postcard && !map.active && viewpoint === "third";
    const eye = third ? follow.view(j, elapsed) : j.eye;
    if (!third) follow.reset();
    const visible = !!player && third && eye !== j.eye;
    let pose = "";
    if (player) {
      player.root.visible = visible;
      if (visible) pose = player.update(j, elapsed);
    }
    if (observe) {
      canvas.dataset.bicycle = String(!!bike?.root.visible);
      canvas.dataset.player = pose;
      canvas.dataset.suit = pose ? (activeSuit ?? "") : "";
      canvas.dataset.frames = String(++submitted);
      canvas.dataset.camera = JSON.stringify([eye.x, eye.y, eye.z, eye.yaw, eye.pitch]);
    }
    if (map.active) {
      if (map.dirty || postcard) {
        map.paint(world, postcard);
      }
      return;
    }
    const fov = eye.fov;
    if (innerWidth < innerHeight) {
      const portrait = 1 - innerWidth / innerHeight;
      // Preserve enough horizontal field for both gate colonnades.
      const wide = 1 - Math.min(1, distance(eye, origin) / 14);
      eye.fov = Math.min(96, fov + portrait * (46 + 36 * wide));
    }
    world.draw(eye, elapsed, lighting, "scene", moving, loop.rate);
    eye.fov = fov;
  }
  function prefetch() {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const load = () => {
          if (!map.active) world.nearby();
        };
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
    showRadar ??= radar(el<HTMLCanvasElement>("#radar"), world.land);
    walking = true;
  }
  // Avoid flashing a loading notice on cached returns. Keep the previous
  // scene until the destination is ready, also when the network fails.
  async function switchScene(message: string, load: () => Promise<void>) {
    input.reset();
    opening = true;
    stopClock?.(performance.now());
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
  async function showMap(from = "map") {
    try {
      save();
      await switchScene("正在载入校园地图", () => map.prepare(world, small));
      // M opens a transient map. Reloading the game still resumes the walk.
      cleanMapURL(query);
      updateAddress("/");
      clearTimeout(toastTimer);
      toast.hidden = true;
      map.enter();
      if (from === "nearby") map.select(byPlace(closest.id));
      draw();
      if (from === "discover") map.directory(true);
    } catch {
      tell("地图暂时无法载入，请稍后重试");
    }
  }
  let drawingRequest = 0;
  function openDrawing() {
    const current = ++drawingRequest;
    const revision = map.revision;
    const requested = () => current === drawingRequest && revision === map.revision && map.active;
    const notice = el("#transfer");
    notice.textContent = "正在载入精细鸟瞰，仍可操作沙盘";
    notice.hidden = false;
    void world
      .prepareMap()
      .then(
        () => {
          if (requested()) map.drawing();
        },
        () => {
          if (requested()) tell("精细鸟瞰暂时无法载入，点击可重试");
        },
      )
      .finally(() => {
        if (current === drawingRequest) notice.hidden = true;
      });
  }
  function back() {
    input.reset();
    map.leave();
    if (viewpoint === "third" && !player) void preparePlayer();
    prefetch();
    world.refresh();
    changed = true;
    prev = 0;
    cleanMapURL(query);
    updateAddress("/");
    canvas.focus({ preventScroll: true });
  }
  function action(key: string, prepared = false) {
    if (opening) return;
    if (map.active) {
      drawingRequest++;
      el("#transfer").hidden = true;
      if (key === "drawing") return openDrawing();
      if (key === "copy") {
        map.sync();
        const link = map.shareLink();
        // M keeps the game URL in the address bar. Provide the actual
        // campus link even when clipboard access is unavailable.
        const manual = () => {
          window.prompt("复制当前视角链接", link);
        };
        if (!navigator.clipboard) manual();
        else
          void navigator.clipboard.writeText(link).then(() => tell("已复制当前视角链接"), manual);
        return;
      }
    }
    if (
      map.active &&
      !prepared &&
      (key === "visit" ||
        key === "trail" ||
        (!walking && ["map", "back", "race", "guide"].includes(key)))
    ) {
      const next = map.destination;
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
          if (key !== "visit" || map.destination === next) action(key, true);
        },
        () => tell("漫游资源暂时未加载，请重试"),
      );
      return;
    }
    switch (key) {
      default:
        if (map.active) map.command(key);
        break;
      case "retry":
        location.reload();
        break;
      case "dismiss":
        skyHelp.close();
        postcard.close();
        help.close();
        break;
      case "discover":
      case "nearby":
      case "map":
        if (map.active) back();
        else void showMap(key);
        break;
      case "back":
        back();
        break;
      case "guide": {
        const p = map.selected?.place;
        if (!p) break;
        j.quit();
        j.goal = j.goal === p ? undefined : p;
        back();
        tell(j.goal ? "前往" + p.name : "已停止指路");
        break;
      }
      case "visit": {
        if (map.selected && map.destination && j.moveTo(map.destination)) {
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
      case "skyHelp":
        input.reset();
        skyHelp.showModal();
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
      case "toggleSound":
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
      case "view":
        if (map.active) return;
        viewpoint = viewpoint === "first" ? "third" : "first";
        remember("perspective", viewpoint);
        if (query.has("view")) {
          query.delete("view");
          updateAddress();
        }
        viewButton();
        follow.reset();
        if (viewpoint === "third") void preparePlayer();
        tell(viewpoint === "third" ? "第三视角 · 拖动可环顾人物" : "第一视角");
        break;
      case "straight":
        j.look(0, 0.045 - j.eye.pitch);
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
      case "skyPhoto":
      case "photo": {
        input.reset();
        draw(true);
        const url = canvas.toDataURL("image/jpeg", 0.95);
        el<HTMLImageElement>("#postcard img").src = url;
        el<HTMLAnchorElement>("#download").href = url;
        el("#postcard span").textContent = map.active
          ? "漳州校区 · " +
            (map.selected?.name ?? (canvas.dataset.model === "whitebox" ? "建筑白模" : "全景沙盘"))
          : vicinity(j.eye) + " · 漳州校区";
        postcard.showModal();
        break;
      }
    }
    changed = true;
    invalidate();
  }
  for (const d of [help, skyHelp, postcard]) {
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
    priorLight = -1,
    priorSound = -1;
  function showTime(index: number, seconds: number) {
    const timing = el("#timing span");
    const text = index + 1 + "/4  " + clock(seconds);
    if (timing.textContent !== text) timing.textContent = text;
  }
  // A stopped runner only needs a readable stopwatch. Use elapsed time, not
  // interval counts, and leave physics, route finding and the radar asleep.
  let stopClock: ((now: number) => void) | undefined;
  function restClock(now: number) {
    const race = j.race;
    if (!race?.started || map.active || document.hidden) return;
    const elapsed = (at: number) => Math.max(0, at - now) / 1000;
    const timer = window.setInterval(() => {
      if (race === j.race) showTime(race.index, race.time + elapsed(performance.now()));
    }, 100);
    stopClock = (at) => {
      clearInterval(timer);
      race.time += elapsed(at);
      stopClock = undefined;
    };
  }
  function hud(now: number) {
    // A read-only pose for route replay. The observer drives the same mouse,
    // touch and keyboard inputs as a visitor and cannot set a position.
    if (observe)
      canvas.dataset.pose = JSON.stringify([j.eye.x, j.feet, j.eye.z, j.eye.yaw, j.eye.pitch]);
    const next = j.next;
    if (j.race) showTime(j.race.index, j.race.time);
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
    // The atlas has its own controls. Leave the hidden walking HUD alone
    // during map gestures, but keep route planning and the trace above live.
    if (map.active || (!changed && now - hudTime < 160 && j.inMotion)) return;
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
      act("dusk").querySelector("i")!.innerHTML = icon(j.dusk ? "sun" : "moon");
      act("dusk").querySelector("span")!.textContent = j.dusk ? "日间" : "傍晚";
      act("dusk").setAttribute("aria-pressed", String(j.dusk));
    }
    const where = el("#location");
    const name = j.inAir ? "空中 · " + Math.round(j.altitude) + " m" : vicinity(j.eye);
    if (where.textContent !== name) where.textContent = name;
    const count = j.stamps.size + " / " + places.length;
    const collection = el("#collection");
    if (collection.getAttribute("aria-label") !== "查看纪念章 " + count) {
      el("#collection b").textContent = count;
      collection.setAttribute("aria-label", "查看纪念章 " + count);
    }
    if (priorSound !== Number(j.sound)) {
      priorSound = Number(j.sound);
      act("audio").setAttribute("aria-pressed", String(j.sound));
      act("audio").innerHTML = icon(j.sound ? "speaker" : "muted");
      el('[data-action="toggleSound"] span').textContent = j.sound ? "关闭声音" : "开启声音";
    }
    if (walking) {
      showRadar?.(j);
      const nearby = act("nearby");
      nearby.hidden = !!next;
      if (!next) {
        let best = Infinity;
        for (const p of places) {
          const metres = distance(p, j.eye);
          if (
            metres < best &&
            (metres > 12 || j.stamps.size === places.length) &&
            (!j.stamps.has(p.id) || j.stamps.size === places.length)
          ) {
            best = metres;
            closest = p;
          }
        }
        if (!Number.isFinite(best)) nearby.hidden = true;
        else {
          const label = closest.name + " · " + Math.round(best) + " m";
          const text = nearby.querySelector("span")!;
          if (text.textContent !== label) text.textContent = label;
          nearby.querySelector("i")!.style.transform =
            "rotate(" +
            angle(Math.atan2(closest.x - j.eye.x, j.eye.z - closest.z) - j.eye.yaw) +
            "rad)";
        }
      }
    }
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
  tip.textContent = touch ? "左侧摇杆移动　滑动画面环顾" : "拖动环顾　·　单击画面锁定鼠标";
  function tick(now: number): boolean {
    if (opening || help.open || skyHelp.open || postcard.open) {
      stopClock?.(now);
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
      // The first physics step accounts for the end of the idle interval.
      if (stopClock) stopClock(physics ? now - stepTime * 1000 : now);
      else if (!physics && j.race?.started) j.race.time += delta;
      if (physics) {
        balance += delta;
        while (balance >= stepTime) {
          j.tick(current);
          balance -= stepTime;
        }
        if (j.sound && j.mode === "walk") audio.walk(j.travelled);
      }
      const diff = Number(j.dusk) - lighting;
      if (diff) lighting += Math.sign(diff) * Math.min(Math.abs(diff), delta * 1.55);
      active =
        held ||
        j.inMotion ||
        lighting !== Number(j.dusk) ||
        now < motionUntil ||
        follow.settling ||
        !!(player?.root.visible && player.settling);
      // Route planning and the stopwatch can run without submitting a new 3D frame.
      if (dirty || physics || active || wasMoving || diff) {
        elapsed += delta;
        // Both rates need one final still frame to publish deferred detail.
        wasMoving = active;
        draw(false, active);
        if (!active || now - lastSave > 1600) {
          save();
          lastSave = now;
        }
      }
      dirty = false;
      active ||= follow.settling || !!(player?.root.visible && player.settling);
    }
    hud(now);
    const awake = active || !!guide?.pending || (map.active && map.dirty);
    if (!active) prev = balance = 0;
    if (!awake) restClock(now);
    return awake;
  }
  if (directMap) {
    await map.prepare(world, small, initialMap, mass);
    map.enter(query);
  } else {
    await enterWalk();
    game.hidden = false;
  }
  draw();
  startTime = performance.now();
  hud(startTime);
  el("#loading").hidden = true;
  performance.mark("zhangzhou-interactive");
  if (map.active) performance.mark("campus-interactive");
  document.body.dataset.ready = "true";
  if (!map.active) {
    void preparePlayer();
    prefetch();
  } else if (query.get("drawing") === "1") openDrawing();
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
