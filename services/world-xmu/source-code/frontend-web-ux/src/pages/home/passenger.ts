import type { Scene } from "three";
import type { Game } from "./game";
import type { Input } from "./hud";
import { waitingPoint } from "./transit-platform";
import type { Transit } from "./transit";
import type { Bus } from "./transit-fleet";
import { platforms, type PlatformId } from "./transit-stops";
import { Ride, upcoming, type Leg } from "./ride-journey";
import { RideView, seats } from "./ride-view";
import { chooseRide } from "./ride-ticket";
import "./passenger.css";

const byId = (id: string) => document.getElementById(id)!;
const nameOf = (id: PlatformId) => platforms[id][0];
const bell = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 19h8M10 21h4M12 2v2m-7 9V10a7 7 0 0114 0v3l2 4H3Z"/></svg>`;
const camera = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h5l2-3h4l2 3h5v14H3Z"/><circle cx="12" cy="13" r="4"/></svg>`;

export class Passenger {
  readonly view: RideView;
  private hud = document.createElement("section");
  private ride?: Ride;
  private origin?: PlatformId;
  private restore?: () => void;
  private timer = 0;
  private blocked = false;
  private holding = false;
  private lastStation?: PlatformId;
  private still = 0;
  home?: ReturnType<Game["snapshot"]>;
  get active() {
    return !!this.ride;
  }
  get waiting() {
    return this.active && this.holding;
  }
  get hiddenBus() {
    return this.view.inside ? this.ride?.bus : undefined;
  }
  constructor(
    private input: Input,
    private transit: Transit,
    scene: Scene,
    private cue: (notes: number[]) => void,
  ) {
    this.view = new RideView(scene);
    const hud = this.hud;
    hud.id = "passenger";
    hud.hidden = true;
    hud.setAttribute("aria-label", "乘车");
    hud.innerHTML = `
    <div id="rideLook"></div>
    <button id="rideBoard" aria-label="查看行程和选站" aria-haspopup="dialog" title="查看行程和选站 (M)">
      <span class="rideHeading"><b id="rideNumber"></b><span id="rideStatus"></span></span>
      <span class="rideStop" aria-live="polite"><strong id="rideName"></strong><span aria-hidden="true">›</span></span>
      <span class="rideTravel"><i id="rideProgress"></i></span>
      <span class="rideReadout"><span id="rideDistance"></span><span id="rideSpeed"></span></span>
    </button>
    <div class="rideConsole">
      <button id="rideSeat">${camera}<span></span></button>
      <button id="rideStay" hidden>继续乘车</button>
      <button id="rideBell">${bell}<span></span></button>
    </div>
    <div id="rideHint" role="status"></div>`;
    document.body.append(hud);
    byId("rideStay").onclick = () => this.resume();
    byId("rideBoard").onclick = () => this.pause();
    byId("rideBell").onclick = () => this.bell();
    byId("rideSeat").onclick = () => this.changeSeat();
    const look = byId("rideLook");
    let x = 0,
      y = 0;
    look.onpointerdown = (e) => {
      look.setPointerCapture(e.pointerId);
      x = e.clientX;
      y = e.clientY;
    };
    look.onpointermove = (e) => {
      if (!look.hasPointerCapture(e.pointerId)) return;
      const unit = 3.5 / Math.min(850, innerWidth);
      this.view.pan((x - e.clientX) * unit, (e.clientY - y) * unit);
      x = e.clientX;
      y = e.clientY;
    };
  }

  choose(panel: HTMLDialogElement, station: PlatformId, line?: string) {
    chooseRide(panel, this.transit, station, line, (bus, leg) => this.board(bus, leg));
  }

  private board(bus: Bus, leg: Leg) {
    const input = this.input,
      g = input.g;
    input.releaseMouse();
    input.clearInput();
    this.home = g.snapshot();
    this.restore = g.suspendTrip();
    g.car = { ...this.home.car };
    this.origin = this.lastStation = leg.from.id;
    this.ride = new Ride(bus);
    this.blocked = this.holding = false;
    this.still = this.timer = 0;
    byId("compact").hidden = true;
    document.querySelector<HTMLDialogElement>("#busMap[open]")?.close();
    input.menu.close();
    document.body.dataset.aboard = "true";
    this.hud.hidden = false;
    byId("rideNumber").textContent = leg.route.line.number;
    this.view.place(g, bus, this.transit.fleet.fraction, 0);
    this.chooseSeat(0);
    input.world.dataset.travel = "bus";
    this.refresh();
    this.cue([587, 880]);
  }
  private chooseSeat(i: number) {
    this.view.select(i);
    this.hud.dataset.seat = String(this.view.seat);
    byId("rideSeat").querySelector("span")!.textContent = seats[this.view.seat]!;
    byId("rideSeat").title = "切换视角 (V)";
  }
  private changeSeat(dir = 1) {
    this.chooseSeat(this.view.seat + dir);
  }
  key(e: KeyboardEvent) {
    if (e.code === "Space" && e.target instanceof HTMLButtonElement) return;
    if (e.code === "Escape" || e.code === "KeyM") {
      e.preventDefault();
      this.pause();
      return;
    }
    if (e.repeat) return;
    if (e.code === "KeyE") this.bell();
    if (this.holding && e.code === "KeyW") this.resume();
    if (e.code === "KeyC") this.chooseSeat(this.view.seat);
    if (e.code === "KeyV" || e.code === "ArrowRight") this.changeSeat();
    if (e.code === "ArrowLeft") this.changeSeat(-1);
  }
  private resume() {
    this.holding = false;
    this.refresh();
  }
  private bell() {
    const r = this.ride;
    if (!r) return;
    if (r.current) {
      this.leave(r.current.id);
      return;
    }
    r.toggle();
    this.cue(r.requested ? [988, 784] : [493]);
    this.refresh();
  }

  private step(ride: Ride, dt: number) {
    const g = this.input.g;
    for (let left = dt; left > 1e-8; left -= 1 / 30) g.crowd?.step(Math.min(left, 1 / 30), g);
    this.transit.move(dt);
    const previous = ride.current;
    ride.update();
    this.timer += dt;
    this.still = ride.bus.wait || ride.bus.speed > 0.2 ? 0 : this.still + dt;
    if (ride.current && ride.current !== previous) {
      this.lastStation = ride.current.id;
      return true;
    }
    return false;
  }

  advance(dt: number) {
    const ride = this.ride;
    if (!ride) return;
    if (this.holding) return;
    const atStop = this.step(ride, dt);
    if (atStop) this.cue([784, 659]);
    this.view.place(this.input.g, ride.bus, this.transit.fleet.fraction, dt);
    // Let the interpolated rear axle settle before stepping onto the pavement.
    if (ride.mustLeave && !atStop && ride.bus.previous === ride.bus.s) {
      this.leave(ride.current!.id);
      return;
    }
    this.refresh();
  }

  // Advance the ordinary crowd and traffic, never camera-speed playback.
  // Closing the dialog stops the skip at the latest safe simulation tick.
  private async skip(panel: HTMLDialogElement, ride: Ride) {
    const target = ride.destination ?? ride.next;
    if (!target) return;
    this.holding = false;
    const label = panel.querySelector("p")!;
    let elapsed = 0,
      arrived = false;
    panel.dataset.skipping = "true";
    panel.querySelector("select")!.disabled = true;
    byId("rideResume").textContent = "结束快进";
    while (panel.open && ride === this.ride && !document.hidden) {
      const end = performance.now() + 9;
      do {
        const stop = this.step(ride, 0.1);
        elapsed += 0.1;
        arrived = stop && (ride.current === target || ride.mustLeave);
      } while (!arrived && this.still < 20 && elapsed < 1500 && performance.now() < end);
      if (arrived || this.still >= 20 || elapsed >= 1500) break;
      label.textContent =
        "前往" +
        nameOf(target.id) +
        " · " +
        (ride.current
          ? "停靠 " + nameOf(ride.current.id)
          : "距" + nameOf(ride.next!.id) + " " + Math.ceil(ride.distance) + " 米");
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    if (ride !== this.ride) return;
    // A canceled skip just resumes at the bus, even between two stops.
    if (arrived) this.step(ride, 0.1);
    // Skipping a single leg should never start a short reaction timer.
    // Keep the real stop visible and let the passenger decide when ready.
    this.holding = arrived && !ride.mustLeave;
    this.view.place(this.input.g, ride.bus, this.transit.fleet.fraction, 0);
    this.refresh();
    if (panel.open) {
      panel.close();
      if (arrived) this.cue([784, 659]);
      if (ride.mustLeave) this.leave(ride.current!.id);
      else if (!arrived && document.hidden) this.pause();
    }
  }

  private refresh() {
    const r = this.ride!;
    const station = r.current ?? r.next!;
    const initial = r.bus.wait > 0 && !r.current;
    const text = (id: string, copy: string) => {
      const el = byId(id);
      if (el.textContent !== copy) el.textContent = copy;
    };
    text("rideName", nameOf(station.id));
    text("rideStatus", r.current ? "已到站" : r.requested ? "下站下车" : "下一站");
    text(
      "rideDistance",
      r.current ? "停靠中" : initial ? "即将发车" : Math.ceil(r.distance) + " m",
    );
    text("rideSpeed", Math.round(r.bus.speed * 3.6) + " km/h");
    byId("rideProgress").style.transform = "scaleX(" + r.progress.toFixed(3) + ")";
    byId("rideStay").toggleAttribute("hidden", !this.holding);
    byId("rideSeat").toggleAttribute("hidden", this.holding);
    const button = byId("rideBell");
    const action = r.current ? "下车" : r.requested ? "取消下车" : "下站下车";
    if (button.querySelector("span")!.textContent !== action) {
      button.querySelector("span")!.textContent = action;
      button.title = action + " (E)";
      if (r.current) button.removeAttribute("aria-pressed");
      else button.setAttribute("aria-pressed", String(r.requested));
    }
    let hint = "";
    if (this.holding) hint = "已到" + nameOf(station.id) + " · 请选择是否下车";
    else if (this.still > 10) hint = "车辆等候通行 · 暂停可返回原处";
    else if (r.destination)
      hint = r.requested ? "已按铃 · 到站自动下车" : "将在" + nameOf(r.destination.id) + "下车";
    else if (r.current) hint = "车辆已停稳 · 可以下车";
    else if (this.timer < 6)
      hint = this.input.mobile ? "滑动环顾 · 点相机换座" : "拖动环顾 · V 换座 · E 按铃";
    text("rideHint", hint);
  }
  private safeStop(station: PlatformId) {
    const g = this.input.g;
    const stop = this.transit.stops.get(station)!;
    for (const side of [1, -1, 1.35, -1.35]) {
      const { point, yaw } = waitingPoint(stop, side);
      const onFoot = g.teleportLanding(point, yaw);
      if (!onFoot || Math.hypot(onFoot.x - point.x, onFoot.z - point.z) > 1.65) continue;
      const { x, z } = onFoot;
      if (g.busAt?.(x, z, 0.45, 0)) continue;
      if (g.crowd?.people.some((p) => !p.tunnel && Math.hypot(x - p.x, z - p.z) < 0.7)) continue;
      return onFoot;
    }
  }
  private leave(station: PlatformId) {
    const at = this.safeStop(station);
    if (!at) {
      this.blocked = true;
      this.pause();
      return;
    }
    this.end();
    const name = nameOf(station);
    if (this.input.g.walkTo(at, at.yaw)) this.input.finishTravel("已下车 · " + name, -1, name);
    else this.input.notify("站旁没有安全落点，已回到乘车前的位置");
  }
  private end() {
    this.view.hide();
    this.hud.hidden = true;
    delete document.body.dataset.aboard;
    this.ride = undefined;
    this.restore?.();
    this.restore = undefined;
    this.home = undefined;
    this.input.clearInput();
    this.input.lastMode = "";
    this.input.refresh(performance.now() / 1000);
  }
  pause() {
    if (!this.ride || document.querySelector("dialog[open]")) return;
    // The close event runs on a later frame. A quick reopen must not bind
    // the return and resume handlers to buttons in the retired dialog.
    document.querySelector("#ridePause:not([open])")?.remove();
    const ride = this.ride;
    const panel = document.createElement("dialog");
    panel.id = "ridePause";
    panel.setAttribute("aria-label", "乘车暂停");
    panel.innerHTML = `<small></small><h2></h2>
      <label for="rideDestination">下车站</label>
      <select id="rideDestination"></select>
      <button id="rideSkip"></button><p role="status"></p>
      <div class="rideButtons"><button id="rideReturn">返回原处</button>
      <button id="rideResume">继续乘车</button></div>`;
    panel.querySelector("small")!.textContent =
      this.ride.bus.track.line.number + " · 从" + nameOf(this.origin!) + "出发";
    panel.querySelector("h2")!.textContent = this.blocked ? "站旁暂时无法下车" : "乘车行程";
    const selector = panel.querySelector("select")!;
    const skip = panel.querySelector<HTMLButtonElement>("#rideSkip")!;
    selector.hidden =
      skip.hidden =
      panel.querySelector("label")!.hidden =
        this.blocked || !ride.next || ride.mustLeave;
    if (!selector.hidden) {
      const options = upcoming(ride.bus.track, ride.bus.next);
      selector.add(new Option("自己按铃下车", ""));
      for (const [i, call] of options.entries()) {
        selector.add(new Option(i + 1 + " 站后　" + nameOf(call.id), String(i)));
      }
      selector.selectedIndex = ride.destination ? options.indexOf(ride.destination) + 1 : 0;
      const change = () => {
        ride.destination = options[selector.selectedIndex - 1];
        skip.textContent = ride.destination
          ? "快进至" + nameOf(ride.destination.id) + "并下车"
          : "快进一站 · " + nameOf(ride.next!.id);
        this.refresh();
      };
      change();
      selector.onchange = change;
      skip.onclick = () => {
        if (!selector.disabled) void this.skip(panel, ride);
      };
    }
    panel.querySelector("p")!.textContent = this.blocked
      ? "站台通道受阻。返回乘车前的位置可以保留原来的行程。"
      : (ride.current ? "本站" : "上一站") +
        " · " +
        nameOf(this.lastStation!) +
        "。返回原处会恢复乘车前的漫游进度。";
    document.body.append(panel);
    const back = () => {
      panel.close();
      this.end();
      this.input.notify("已回到乘车前的位置");
    };
    byId("rideResume").hidden = this.blocked;
    byId("rideResume").onclick = () => {
      this.resume();
      panel.close();
    };
    byId("rideReturn").onclick = back;
    panel.oncancel = () => {
      if (this.blocked) back();
    };
    panel.onclose = () => panel.remove();
    panel.showModal();
    if (!this.blocked) byId("rideResume").focus({ preventScroll: true });
  }
}
