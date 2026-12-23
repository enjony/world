import { clamp, type Point, type Pose } from "../geography";
import { lookup } from "../region/stops";
import {
  approach,
  ids,
  insideOffice,
  lobby,
  offices,
  parking,
  relative,
  type Office,
} from "./offices";
import {
  advice,
  delta,
  itinerary,
  lake,
  locate,
  plan,
  steer,
  type Destination,
  type Path,
} from "./routes";
import { completed, remember, workstation } from "./workstation";
import type * as T from "three";
import "./trip.css";

type Hooks = {
  canvas: HTMLCanvasElement;
  scene: T.Scene;
  p: Pose;
  active(): boolean;
  aerial(): boolean;
  invalidate(): void;
  reset(): void;
  look(p: Pose, yaw: number, pitch: number): void;
  move(p: Pose, forward: number, side: number, distance: number): void;
  drive(dt: number, forward: number, side: number, boost: boolean): boolean;
  travel(place: NonNullable<ReturnType<typeof lookup>>, signal: AbortSignal): Promise<void>;
  notice(s: string): void;
};
const metres = (m: number) => (m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m");
const name = (id: Destination) => (id === "yinshanhu" ? "尹山湖" : offices[id].name);
const spot = (id: Destination) => (id === "yinshanhu" ? lake : parking(offices[id]));
const gap = (p: Pose, q: Point) => Math.hypot(p.x - q[0], p.z - q[1]);
const places: Destination[] = ["yinshanhu", ...ids];
const mouth = lookup("dushu-south")!;
const portal: Point = [mouth.x, mouth.z];
const el = (id: string) => document.getElementById(id) as HTMLButtonElement;
const selected = (mode?: string) => mode === "car" || mode === "bike";
type Trip = { path: Path; from: Destination; to: Destination };
function context(p: Pose) {
  for (const id of ids) {
    const office = offices[id];
    const [u, v] = relative(p, office);
    if (Math.abs(u) < (v > 0 ? 5.4 : 7.37) && v >= -15.9 && v <= 78.2)
      return { office, u, v, near: Math.hypot(u, v - approach) < 1.31 && v >= approach - 0.68 };
  }
}
function findRoute(p: Pose, to: Destination): Trip | undefined {
  const here = context(p);
  const from = here?.office.id ?? places.find((id) => gap(p, spot(id)) < 6);
  if (from === to) return;
  if (from) return { from, to, path: itinerary(plan(to, from)) };
  // Rejoin a drive after reload. Match the nearest actual road, never pull
  // across the concrete median or bring a driver through a building.
  let best: Trip | undefined,
    score = 7.2;
  for (const start of places) {
    if (start === to) continue;
    const path = itinerary(plan(to, start));
    const fix = locate(path, p);
    if (fix.offset > score) continue;
    if (fix.along >= path.total - 1) continue;
    score = fix.offset;
    best = { path, from: start, to };
  }
  return best;
}

export function commute(h: Hooks) {
  const { canvas, p } = h,
    menu = document.querySelector<HTMLDialogElement>("#trip-menu")!;
  let trip: Trip | undefined, exit: Office | undefined, walking: Office | undefined;
  let seat: ReturnType<typeof workstation> | undefined;
  let auto = false,
    assist = true,
    arrived: Destination | undefined;
  let stopped = 0,
    speed = 0,
    heading = 0,
    lastMode = canvas.dataset.travel;
  let facing: Office | undefined, curb: Office | undefined;
  let running: AbortController | undefined;
  let action = () => {},
    last = "",
    lastUpdate = -Infinity;
  const strip = document.createElement("section");
  strip.id = "directions";
  strip.setAttribute("aria-label", "通勤指引");
  strip.hidden = true;
  strip.innerHTML = `<div id="trip-arrow" aria-hidden="true">↑</div><div id="trip-info"><strong></strong><span></span></div><button id="trip-action"></button><button id="trip-other" hidden></button><button id="trip-close" aria-label="离开工位" hidden>×</button>`;
  document.body.append(strip);
  const header = strip.querySelector("strong")!,
    sub = strip.querySelector("span")!;
  const button = el("trip-action"),
    other = el("trip-other"),
    arrow = el("trip-arrow");
  const touch = matchMedia("(pointer:coarse)").matches;
  const inCar = () => canvas.dataset.travel === "car";
  const onFoot = () => canvas.dataset.travel === "walk";
  function pause() {
    auto = false;
    walking = facing = undefined;
    stopped = 0;
    speed = 0;
    lastUpdate = -Infinity;
  }
  function change() {
    lastUpdate = -Infinity;
    h.invalidate();
  }
  function off() {
    pause();
    if (seat) {
      seat.dispose();
      seat = undefined;
    }
    exit = arrived = trip = curb = undefined;
    assist = true;
    delete canvas.dataset.destination;
    delete canvas.dataset.work;
    delete canvas.dataset.stage;
    delete canvas.dataset.distance;
    delete document.documentElement.dataset.desk;
    strip.hidden = true;
    last = "";
    change();
  }
  function resetMotion() {
    pause();
    h.reset();
    change();
  }
  function start(next: Trip) {
    off();
    trip = next;
    canvas.dataset.destination = next.to;
    const here = context(p);
    if (here && here.office.id !== next.to && gap(p, parking(here.office)) > 1.25 && onFoot()) {
      exit = here.office;
    }
    // A chosen start pin should not keep overriding a newly saved drive.
    const url = new URL(location.href);
    if (url.pathname === "/" && (url.searchParams.has("place") || url.searchParams.has("at"))) {
      for (const key of ["place", "at", "side", "view"]) url.searchParams.delete(key);
      history.replaceState(null, "", url);
    }
    change();
  }
  async function choose(to: Destination) {
    if (running) return;
    const current = findRoute(p, to);
    if (current) {
      start(current);
      menu.close();
      return;
    }
    if (context(p)?.office.id === to) {
      off();
      arrived = to;
      menu.close();
      change();
      return;
    }
    if (to === "yinshanhu") return;
    const controller = new AbortController();
    running = controller;
    const text = menu.querySelector("p")!;
    text.textContent = "正在载入尹山湖街景…";
    try {
      await h.travel(lookup("yinshanhu")!, controller.signal);
      if (controller.signal.aborted) return;
      start({ from: "yinshanhu", to, path: itinerary(plan(to)) });
      menu.close();
    } catch {
      if (!controller.signal.aborted) text.textContent = "暂时无法载入尹山湖，请重试。";
    } finally {
      if (running === controller) running = undefined;
    }
  }
  menu.addEventListener("close", () => {
    if (menu.open) return;
    el("commute").setAttribute("aria-expanded", "false");
    running?.abort();
    running = undefined;
    change();
  });
  function open() {
    if (!h.active() || menu.open) return;
    if (h.aerial()) {
      h.notice("请先回到地面");
      return;
    }
    if (seat) {
      h.notice("请先从工位起身");
      return;
    }
    if (canvas.dataset.travel === "flight") {
      h.notice("请先在路面降落");
      return;
    }
    resetMotion();
    const here = context(p);
    const nearby = places.some((id) => gap(p, spot(id)) < 6);
    const choices = places
      .map((id) => ({ id, request: findRoute(p, id) }))
      .filter(({ id, request }) => id !== "yinshanhu" || !!request);
    const resume = nearby || !!here || choices.some((row) => row.request);
    const count = ids.filter(completed).length;
    menu.innerHTML = `<form method="dialog"><button class="close" aria-label="关闭通勤路线">×</button></form>
   <div class="eyebrow">苏州漫游 · 通勤</div>
   <h2 id="trip-heading">${resume ? "选择目的地" : "从尹山湖出发"}</h2>
   <p>${resume ? "从所在位置继续。沿导航开车，停车后步行。" : "前往北岸住宅区，开车穿过独墅湖南隧道，进楼到工位上班。"}</p>
   <div id="trip-options"></div>
   <small>已完成 ${count} / 3 处工位任务 · 记录仅保存在本机</small>`;
    for (const { id, request } of choices) {
      const option = document.createElement("button");
      option.dataset.to = id;
      const distance = request ? metres(locate(request.path, p).remaining) : undefined;
      const office = id !== "yinshanhu" && here?.office.id === id;
      const label = office
        ? "步行到工位"
        : (distance ?? (resume ? "从尹山湖出发" : metres(itinerary(plan(id)).total)));
      const done = id !== "yinshanhu" && completed(id);
      option.innerHTML = `<b>${name(id)}${done ? " ✓" : ""}</b><span>${label}　›</span>`;
      option.onclick = () => void choose(id);
      menu.querySelector("#trip-options")!.append(option);
    }
    if (trip) {
      const stop = document.createElement("button");
      stop.id = "stop-trip";
      stop.textContent = "结束导航";
      stop.onclick = () => {
        off();
        menu.close();
      };
      menu.append(stop);
    }
    menu.showModal();
    el("commute").setAttribute("aria-expanded", "true");
  }
  function walk(o: Office) {
    facing = curb = undefined;
    if (walking) {
      resetMotion();
      return;
    }
    walking = o;
    assist = true;
    stopped = 0;
    change();
  }
  function sit(o: Office) {
    if (seat || !onFoot() || !context(p)?.near) return;
    resetMotion();
    exit = undefined;
    seat = workstation(h.scene, p, o);
    document.documentElement.dataset.desk = "true";
    change();
  }
  function leave() {
    if (!seat || seat.leaving) return;
    exit = seat.office;
    arrived = undefined;
    seat.leave();
    h.reset();
    change();
  }
  function answer(i: number) {
    if (!seat || seat.moving) return;
    if (seat.choose(i) && !remember(seat.office.id)) h.notice("已完成，本次记录仅在当前页面有效");
    change();
  }
  function cruise() {
    if (!trip || !inCar()) return;
    if (auto) {
      resetMotion();
      return;
    }
    if (locate(trip.path, p).offset > 6.9) {
      h.notice("请先靠近小地图上的导航线");
      return;
    }
    assist = true;
    auto = true;
    stopped = 0;
    change();
  }
  function show(
    stage: string,
    title: string,
    note: string,
    label: string,
    click: () => void,
    angle?: number,
    alt?: string,
  ) {
    action = click;
    const key = [stage, title, note, label, alt].join("|");
    if (last !== key || strip.hidden) {
      last = key;
      strip.hidden = false;
      header.textContent = title;
      sub.textContent = note;
      button.textContent = label;
      button.disabled = !label || !!seat?.moving;
      button.hidden = !label;
      other.hidden = !alt;
      other.textContent = alt ?? "";
      el("trip-close").hidden = !seat || seat.state === "done";
      strip.dataset.stage = canvas.dataset.stage = stage;
      arrow.hidden = angle === undefined;
    }
    if (angle !== undefined) arrow.style.transform = "rotate(" + delta(angle - p.yaw) + "rad)";
  }
  function prompt(now: number) {
    if (h.aerial() || canvas.dataset.travel === "flight") {
      strip.hidden = true;
      delete canvas.dataset.stage;
      return;
    }
    if (now - lastUpdate < 82 && !seat && speed > 1 && inCar() && !strip.hidden) return;
    lastUpdate = now;
    if (seat) {
      button.disabled = seat.moving;
      canvas.dataset.work = seat.office.id + "-" + seat.state;
      if (seat.leaving) {
        strip.hidden = true;
        return;
      }
      if (seat.state === "done") {
        show("done", "任务完成", seat.office.name, "起身", leave);
        return;
      }
      if (seat.state === "ready") {
        show("seated", seat.office.name, seat.job.title, "开始工作", () => {
          seat?.start();
          change();
        });
        return;
      }
      const [first, second] = seat.job.choices;
      show(
        "working",
        seat.job.title,
        seat.state === "retry" ? seat.job.note : seat.job.prompt,
        first!,
        () => answer(0),
        undefined,
        second,
      );
      return;
    }
    const here = context(p);
    if (trip) {
      const { path, to } = trip;
      const fix = locate(path, p),
        a = advice(path, fix, p);
      canvas.dataset.distance = String(Math.round(fix.remaining));
      heading = a.heading;
      const close = a.end < (assist ? 0.52 : 2.15) && fix.remaining < 2.15 && speed < 0.28;
      if (!exit && to !== "yinshanhu" && onFoot() && here?.office.id === to) {
        trip = undefined;
        arrived = to;
        delete canvas.dataset.distance;
        delete canvas.dataset.destination;
      } else if (!exit && close) {
        if (to === "yinshanhu" && onFoot()) {
          off();
          arrived = to;
        } else {
          show("park", name(to) + "到了", "停车后下车", "下车", () =>
            el(inCar() ? "car" : "bike").click(),
          );
          return;
        }
      } else if (!exit) {
        if (!inCar()) {
          show(
            "board",
            name(to) + " · " + metres(fix.remaining),
            fix.offset > 7 ? "先回到导航线附近" : "沿线行驶 · 随时可手动转向",
            "上车",
            () => el("car").click(),
            heading,
          );
          return;
        }
        const hint =
          fix.offset > 7
            ? "已偏离路线"
            : a.exit < 78
              ? metres(a.exit) + (a.turn > 0 ? " 后右转" : " 后左转")
              : assist
                ? auto
                  ? "巡航中"
                  : touch
                    ? "上推摇杆"
                    : "按 W 前进"
                : "手动驾驶";
        const bearing = a.exit < 50 ? p.yaw + (Math.sign(a.turn) * Math.PI) / 2 : a.heading;
        const label = auto ? "暂停巡航" : assist ? "巡航" : "恢复导航";
        show(
          "drive",
          a.caption.split(" · ")[0] + " · " + metres(fix.remaining),
          hint + "　" + Math.round(speed * 3.6) + " km/h",
          label,
          cruise,
          bearing,
        );
        return;
      }
    }
    if (exit && onFoot()) {
      const o = exit;
      if (gap(p, parking(o)) < 1.25 || !here || here.office !== o) {
        exit = walking = undefined;
        change();
        if (!trip && gap(p, parking(o)) < 1.25) {
          curb = o;
          show("back", "回到路边", "选择下一站或自由探索", "通勤路线", open);
          return;
        }
        lastUpdate = -Infinity;
        prompt(now);
        return;
      }
      const [x, z] = walkingTarget(o);
      show(
        "exit",
        o.name + " · 出楼",
        metres(gap(p, parking(o))) + " 到路边",
        walking ? "停下" : "走到车边",
        () => walk(o),
        Math.atan2(x - p.x, p.z - z),
      );
      return;
    }
    if (curb) {
      if (onFoot() && gap(p, parking(curb)) < 1.25) {
        show("back", "回到路边", "选择下一站或自由探索", "通勤路线", open);
        return;
      }
      curb = undefined;
    }
    if (here && onFoot()) {
      const { office: o, near } = here;
      if (near) {
        walking = undefined;
        show("desk", o.name, completed(o.id) ? "已完成 · 可再次体验" : "已到工位", "坐下", () =>
          sit(o),
        );
        return;
      }
      const [x, z] = walkingTarget(o);
      show(
        "enter",
        o.name,
        Math.round(gap(p, lobby(o, 0, approach))) +
          " m · " +
          (here.v > 0 ? "穿过门厅" : "前方是工位"),
        walking ? "停下" : "走向工位",
        () => walk(o),
        Math.atan2(x - p.x, p.z - z),
      );
      return;
    }
    if (gap(p, lake) < 18 || gap(p, portal) < 12) {
      show(
        "origin",
        arrived === "yinshanhu" ? "已回到尹山湖" : "通勤去上班",
        "选择微软办公楼",
        "选路线",
        open,
      );
      return;
    }
    delete canvas.dataset.stage;
    strip.hidden = true;
  }
  // Route through the open centre of the glass lobby and keep the chair
  // solid. Waypoints guide the walker; every step goes through advance().
  function walkingTarget(o: Office) {
    const [u, v] = relative(p, o);
    const out = exit === o;
    if (Math.abs(u) > 0.55 && v > 1.4 && !out) return lobby(o, 0, Math.max(1.35, v - 3.6));
    if (Math.abs(u) > 0.55 && v < -1.4 && out) return lobby(o, 0, Math.min(-1.35, v + 2.2));
    return out ? parking(o) : lobby(o, 0, approach);
  }
  function tick(dt: number, forward: number, side: number, boost: boolean) {
    if (seat) {
      seat.move(dt);
      if (seat.ended) {
        seat.dispose();
        seat = undefined;
        delete document.documentElement.dataset.desk;
        delete canvas.dataset.work;
        change();
      }
      return true;
    }
    if (lastMode !== canvas.dataset.travel) {
      const parked =
        lastMode === "car" && onFoot() && trip && trip.to !== "yinshanhu"
          ? offices[trip.to]
          : undefined;
      pause();
      lastMode = canvas.dataset.travel;
      if (parked && gap(p, parking(parked)) < 2.5) facing = parked;
      if (!onFoot()) exit = undefined;
      change();
    }
    // On dismount the car is parallel to the kerb. Pan towards the real
    // entrance without moving the player. Any movement takes over instantly.
    if (facing) {
      if (forward || side || !onFoot()) facing = undefined;
      else {
        const [x, z] = lobby(facing);
        const angle = delta(Math.atan2(x - p.x, p.z - z) - p.yaw);
        const correction = 0.065 - p.pitch;
        h.look(p, clamp(angle, -dt * 3.56, dt * 3.56), clamp(correction, -dt, dt));
        if (Math.abs(angle) < 0.01 && Math.abs(correction) < 0.01) facing = undefined;
        return true;
      }
    }
    if (walking && onFoot()) {
      if (forward || side) {
        pause();
        return false;
      }
      const o = walking;
      const [x, z] = walkingTarget(o);
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < 0.22) {
        walking = undefined;
        change();
        return true;
      }
      const angle = delta(Math.atan2(x - p.x, p.z - z) - p.yaw);
      h.look(p, clamp(angle, -dt * 3.1, dt * 3.1), clamp(-0.055 - p.pitch, -dt, dt));
      const before = [p.x, p.z] as Point;
      if (Math.abs(angle) < 0.46) h.move(p, 1, 0, Math.min(dt * 3.64, d));
      stopped = Math.abs(angle) < 0.46 && gap(p, before) < 0.0001 ? stopped + dt : 0;
      if (stopped > 0.8) {
        resetMotion();
        h.notice("前方有障碍，请绕开后继续");
      }
      return true;
    }
    const before = [p.x, p.z] as Point;
    if (inCar() && trip) {
      if (Math.abs(side) > (touch ? 0.28 : 0.12) || forward < 0) {
        if (assist || auto) {
          assist = auto = false;
          change();
        }
      } else if (assist) {
        const { fix, a, turn, demand } = steer(trip.path, p, dt, auto ? 1 : forward, boost);
        if (a.end < 0.5 && fix.remaining < 1) {
          resetMotion();
          assist = false;
          return true;
        }
        if (fix.offset > 7) {
          assist = auto = false;
          h.notice("偏离路线，请按小地图回到导航线");
        } else if (auto || forward > 0 || speed > 0.15) {
          h.look(p, turn, clamp(-0.036 - p.pitch, -dt * 0.76, dt * 0.76));
          const localRoad = /创意产业园|中盟西门|园内路|停车/.test(
            trip.path.legs[fix.index]!.label,
          );
          const throttle = localRoad ? Math.min(demand, 10 / (boost ? 38.5 : 22)) : demand;
          const driven = h.drive(dt, throttle, 0, boost);
          speed = dt ? gap(p, before) / dt : 0;
          stopped = demand > 0.1 && speed < 0.08 ? stopped + dt : 0;
          if (stopped > 0.84) {
            resetMotion();
            assist = false;
            h.notice("前方有障碍，请手动绕行");
          }
          return driven;
        }
      }
    }
    const driven = h.drive(dt, forward, side, boost);
    speed = dt ? gap(p, before) / dt : 0;
    return driven;
  }
  function press() {
    if (!h.active() || strip.hidden || button.disabled || seat?.moving) return;
    action();
  }
  button.onclick = press;
  other.onclick = () => answer(1);
  el("trip-close").onclick = leave;
  window.addEventListener(
    "keydown",
    (e) => {
      if (!h.active() || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.code === "KeyT") {
        e.preventDefault();
        press();
      }
      if (seat) {
        if (e.code === "Digit1" || e.code === "Digit2") {
          e.preventDefault();
          answer(e.code === "Digit1" ? 0 : 1);
        }
        if (e.code === "Escape") {
          e.preventDefault();
          e.stopImmediatePropagation();
          leave();
        }
      }
    },
    true,
  );
  for (const id of ["car", "bike", "flight", "aerial", "center"]) {
    el(id).addEventListener(
      "click",
      (e) => {
        if (
          seat ||
          ((id === "car" || id === "bike" || id === "flight") && insideOffice(p) && onFoot())
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          h.notice(seat ? "请先起身" : "请到室外再切换移动方式");
        } else if (id !== "center") pause();
      },
      true,
    );
  }
  canvas.addEventListener("pointerdown", () => {
    facing = undefined;
  });
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", pause);
  window.addEventListener("pagehide", pause);
  return {
    open,
    off,
    pause,
    prompt,
    tick,
    label() {
      const nearby = context(p);
      if (nearby && nearby.v < 31 && onFoot()) return lookup(nearby.office.id);
    },
    moving: () => auto || !!walking || !!facing || !!seat?.moving,
    indoors: (x: number, z: number) => !!insideOffice({ x, z }) && selected(canvas.dataset.travel),
    blockView: () => !!seat || !!(p.under && p.x > 5700 && p.x < 8470 && p.z > 5900 && p.z < 6620),
    draw(camera: T.PerspectiveCamera) {
      seat?.sit(camera);
    },
    route(ctx: CanvasRenderingContext2D) {
      if (!trip) return;
      ctx.save();
      ctx.beginPath();
      const first = trip.path.legs[0]!;
      ctx.moveTo(...first.a);
      for (const leg of trip.path.legs) ctx.lineTo(...leg.b);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = "#173f53";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = "#52eedd";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    },
  };
}
