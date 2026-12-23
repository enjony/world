import { touchActions } from "./touch-actions";
import { afterPlayable } from "./daylight";
import { inside } from "./geography";
import { canWarm, prepareModules, prepareTravel } from "../../shared/warm";
import { gameTitle } from "../../shared/site";
import { artsWalk, artsCourt } from "./arts-plan";
import { dockOrigin, dockHeading } from "./training-dock";
import { gatePoint, gates } from "./gates";
import { orbitLimit } from "../../../../backend-service/save";
import { west, east } from "./relief";
import { completeGrid } from "./heightmap";
import { Game, distance, stampRadius, stops, type Point, type WalkTarget } from "./game";
import type { WalkingGuide } from "./walking-route";
import { chenPlaque, chenWalk } from "./chen-plaza";
import {
  mapContext,
  guide,
  mapSelection,
  previewTravel,
  travelTo,
  travelTarget,
  type PrepareArrival,
} from "./atlas";
import { outfits } from "./outfits";
const el = (id: string) => document.getElementById(id)!;
function text(id: string, value: string) {
  const node = el(id);
  if (node.textContent !== value) node.textContent = value;
}
function drawMap(g: Game, full: boolean, route?: WalkingGuide, compact = false) {
  const { ctx, x, z, circle, canvas, radius: r } = mapContext(g, full, compact);
  route?.draw(ctx, x, z, full);
  ctx.textBaseline = "middle";
  stops.forEach((s, i) => {
    if (route?.id === i) circle(s.x, s.z, r + 5, "#48f6e7");
    circle(s.x, s.z, r + 2, "#123147");
    circle(s.x, s.z, r, g.visited.has(i) ? "#67ecc1" : "#ffce4c");
    if (full) {
      ctx.fillStyle = "#0b3044";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(String(i + 1), x(s.x), z(s.z) + 1);
    }
  });
  if (!g.driving) {
    circle(g.car.x, g.car.z, 11, "#fff");
    circle(g.car.x, g.car.z, 8, "#ec352a");
  }
  ctx.save();
  ctx.translate(x(g.subject.x), z(g.subject.z));
  ctx.rotate(g.view);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#163853";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(14, 15);
  ctx.lineTo(0, 9);
  ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("N", canvas.width / 2, 22);
  if (compact) {
    ctx.font = "bold 21px sans-serif";
    ctx.fillText("点击地图传送   ·   M 收起", canvas.width / 2, canvas.height - 24);
  }
}

type WalkRequest = { guide?: WalkingGuide; failed?: boolean };
export class Input {
  ride?: import("./passenger").Passenger;
  trials?: import("./trials").Trials;
  constructor(
    readonly g: Game,
    readonly prepareArrival: PrepareArrival,
    private readonly district: () => Promise<unknown>,
  ) {}
  menu = el("menu") as HTMLDialogElement;
  world = el("world");
  keys = new Set<string>();
  mobile = navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches;
  private goal = -1;
  private walk?: WalkRequest;
  private revisit = false;
  get navigation() {
    return this.walk?.guide;
  }
  private selectGoal(id: number) {
    this.goal = id;
    this.revisit = id >= 0 && this.g.visited.has(id);
    this.navigation?.dispose();
    this.walk = undefined;
    this.waypoint = undefined;
    this.mapTime = -1;
  }
  private updateRoute() {
    const { g, goal, waypoint } = this;
    const destination = goal >= 0 ? goal : waypoint?.navigate ? waypoint : undefined;
    if (destination === undefined) return;
    if (goal >= 0 && g.landmarkDistance(goal) < stampRadius(goal)) {
      if (this.revisit) this.notify("已抵达 · " + stops[goal]!.name);
      this.selectGoal(-1);
      return;
    }
    if (!g.walkingOnGround) {
      this.navigation?.dispose();
      this.walk = undefined;
      return;
    }
    if (waypoint && !g.underground && distance(g.player, waypoint) < 1.65) {
      // End an assisted approach at the entrance. A free walker keeps control.
      if (this.navigation?.following) {
        this.clearInput();
        // Braking from a sprint and a walk leaves different sight lines.
        if (distance(waypoint, chenWalk) < 0.1 && !this.steady.matches)
          g.faceArrival(chenPlaque, chenPlaque.offset, chenWalk.pitch);
        else if (waypoint.entrance && !this.steady.matches)
          g.faceArrival(waypoint.entrance, 0, waypoint.pitch ?? 0);
      }
      this.arrival = waypoint;
      this.selectGoal(-1);
      this.notify("已抵达 · " + waypoint.name);
      return;
    }
    if (!this.walk) {
      const request: WalkRequest = {};
      this.walk = request;
      void Promise.all([import("./walking-route"), this.district()])
        .then(([mod]) => {
          if (request === this.walk) request.guide = new mod.WalkingGuide(g, destination);
        })
        .catch(() => {
          if (request !== this.walk) return;
          request.failed = true;
          this.notify("步行路线暂不可用，箭头指向目的地");
        });
    }
    this.walk.guide?.update();
  }
  private waypoint?: WalkTarget & { navigate: boolean };
  readInscription?: () => void;
  // A named walk destination can be much closer than the nearest scored landmark.
  private arrival?: Point & { name: string };
  followPoint = (point: WalkTarget, walked: boolean) => {
    this.finishTravel(
      (walked ? "已抵达 · " : "指向 · ") + point.name,
      -1,
      walked && !point.name.startsWith("AED") ? point.name : undefined,
    );
    this.waypoint = { ...point, navigate: !walked };
    this.mapTime = -1;
  };
  noticeTimer = 0;
  lastMode = "";
  mapTime = -1;
  private radar = "";
  private radarAreas?: Game["areas"];
  stick = el("stick");
  knob = this.stick.firstElementChild as HTMLElement;
  pointer = -1;
  private origin?: DOMRect;
  private clearTaps = touchActions(el("hud"));
  private holds = new Map<string, number>();
  private release(id: string) {
    this.holds.delete(id);
    this.keys.delete(id);
    el(id).classList.remove("held");
  }
  look?: PointerEvent;
  private mouseLook?: "requesting" | "active";
  readonly canLock =
    this.world.dataset.quality !== "mobile" &&
    typeof this.world.requestPointerLock === "function" &&
    typeof document.exitPointerLock === "function";
  h = 0;
  v = 0;
  get locked() {
    return document.pointerLockElement === this.world;
  }
  get lookHint() {
    if (this.locked) return "<kbd>Esc</kbd> 释放鼠标";
    return this.canLock ? "<kbd>单击画面</kbd> 锁定鼠标" : "<kbd>拖动</kbd> 环顾";
  }
  releaseMouse() {
    this.mouseLook = undefined;
    if (this.locked) document.exitPointerLock();
  }
  notify(text: string) {
    const output = el("notice");
    output.textContent = text;
    output.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (output.hidden = true), 2400);
  }
  refresh(time: number) {
    const mode = this.g.driving;
    const flying = this.g.flying;
    const { biking, boating, falling } = this.g;
    const room = !!this.g.footSupport?.floor;
    const state = [
      mode,
      flying,
      falling,
      biking,
      boating,
      this.g.underground,
      this.g.onRoof,
      this.g.onBridge,
      this.g.approachingRoof,
      room,
    ]
      .map(Number)
      .join("");
    if (state !== this.lastMode) {
      const wasBoat = this.world.dataset.travel === "water";
      this.world.dataset.surface = this.g.onBridge
        ? "bridge"
        : this.g.onRoof
          ? "roof"
          : this.g.underground
            ? "tunnel"
            : flying
              ? "air"
              : boating
                ? "water"
                : "ground";
      this.lastMode = state;
      // Sprint and brake share a button. A held sprint must never turn
      // into braking when a different finger boards the car (or vice versa).
      const previousCar = this.world.dataset.travel === "car";
      if (mode !== previousCar) {
        this.release("boost");
        this.release("gas");
      }
      // Descending onto water can deploy the canopy without a button
      // press. Retire powered controls while keeping the steering thumb.
      if (!flying || falling) {
        this.release("rise");
        this.release("sink");
      }
      if (falling) this.release("boost");
      this.world.dataset.travel = mode
        ? "car"
        : falling
          ? "drop"
          : boating
            ? "water"
            : flying
              ? biking
                ? "wing"
                : "jet"
              : biking
                ? "bike"
                : "walk";
      if (boating) this.notify("已登上摩托艇 · 可直接腾云");
      else if (wasBoat && !flying && !mode) this.notify("已靠岸 · 恢复步行");
      el("actions").classList.toggle("flying", flying);
      el("actions").classList.toggle("travel", !mode);
      el("flight").hidden = mode || this.g.underground || room;
      const flightAction = falling ? "复飞" : flying ? "降落" : "腾云";
      el("flight").querySelector("span")!.textContent = flightAction;
      el("flight").title = flightAction + " (F)";
      el("bike").hidden = room || mode || boating || falling || this.g.onRoof || this.g.onBridge;
      const bikeAction = flying ? (biking ? "背包" : "飞翼") : biking ? "下摩托" : "摩托";
      el("bike").querySelector("span")!.textContent = bikeAction;
      el("bike").title = bikeAction + " (B)";
      el("rise").hidden = el("sink").hidden = !flying || falling;
      el("perspective").hidden = !room && !mode && !flying && !biking && !boating;
      el("enter").querySelector("span")!.textContent = mode ? "下车" : "上车";
      el("boost").hidden = falling;
      el("boost").textContent = mode
        ? "刹车"
        : biking
          ? "氮气"
          : flying || boating
            ? "加速"
            : "冲刺";
      el("gas").hidden = !mode;
      el("vehicle").hidden = !(mode || biking || boating || flying);
      const movement = falling
        ? "<kbd>W A S D</kbd> 调整落点 <kbd>F</kbd> 复飞"
        : flying
          ? "<kbd>W A S D</kbd> 飞行 <kbd>空格</kbd> 上升 <kbd>Q</kbd> 下降 <kbd>Shift</kbd> 加速"
          : mode
            ? "<kbd>W S</kbd> 油门 / 倒车 <kbd>A D</kbd> 转向 <kbd>空格</kbd> 刹车"
            : boating
              ? "<kbd>W A S D</kbd> 驾艇 <kbd>Shift</kbd> 加速 · 靠岸自动下艇"
              : "<kbd>W A S D</kbd> 移动 <kbd>Shift</kbd> 加速 <kbd>T</kbd> 换装 <kbd>N</kbd> 时段";
      el("help").innerHTML =
        `<span class="movement">${movement}</span><span id="lookHint">${this.lookHint}</span>` +
        '<span class="mapShortcut"><kbd>M</kbd> 地图</span>';
    }
    if (room || mode || flying || boating || biking) {
      const view = el("perspective").querySelector("span")!;
      const label = mode
        ? this.g.hoodView
          ? "跟车视角"
          : "车头视角"
        : (room ? this.g.roomView : this.g.firstPerson)
          ? "第三人称"
          : "第一人称";
      if (view.textContent !== label) view.textContent = label;
    }
    el("enter").toggleAttribute("hidden", !mode && !this.g.canEnter);
    // Slice an outstanding search over animation frames. Updating the rest of
    // the map at its normal rate keeps the HUD cheap while following a route.
    if (
      !this.trials?.active &&
      this.walk?.guide?.state === "planning" &&
      time - this.mapTime < 0.08
    ) {
      this.walk.guide.update();
      if (this.walk.guide.state !== "planning") this.mapTime = -1;
    }
    if (time - this.mapTime < 0.08) return;
    this.mapTime = time;
    const speed = (this.g.speed < 0 ? "R " : "") + Math.round(Math.abs(this.g.speed) * 3.6);
    text("speed", speed);
    if (flying && !falling) {
      const label = this.g.overBridge ? "桥面降落" : this.g.overRoof ? "屋顶降落" : "降落";
      const action = el("flight");
      if (action.querySelector("span")!.textContent !== label) {
        action.querySelector("span")!.textContent = label;
        action.title = label + " (F)";
      }
    }
    if (this.trials?.active) return;
    const { x, z } = this.g.subject;
    const closest = this.g.underground
      ? stops[16]!
      : (this.g.areas.find(
          (area) => inside(area.outline, x, z) && !area.holes?.some((ring) => inside(ring, x, z)),
        ) ?? stops[this.g.nearest()]!);
    if (
      this.arrival &&
      (distance(this.arrival, this.g.subject) > 12 ||
        flying ||
        boating ||
        this.g.underground ||
        this.g.onBridge)
    )
      this.arrival = undefined;
    const support = this.g.footSupport;
    // After stepping inside, retire the pin used for "在此步行".
    // Explicit routes from the map have their own arrival conditions.
    if (support?.floor && this.waypoint?.entrance && !this.waypoint.navigate) {
      this.waypoint = undefined;
      this.arrival = undefined;
    }
    const local = support?.floor ? closest.name : this.arrival?.name;
    const sign = support?.floor ? this.g.walks?.roomAt(x, z, support.y) : undefined;
    const classroom = sign?.code;
    const onFoot = support?.deck.count
      ? "楼梯"
      : support?.floor
        ? support.deck.platform
          ? "楼梯平台"
          : support.floor + " 楼" + (classroom ? " · " + classroom + " 教室" : "")
        : "";
    const label = el("location");
    const name =
      this.g.onBridge || this.g.approachingBridge ? this.g.bridgeName : (local ?? closest.name);
    if (label.textContent !== name) {
      // Keep the personal name together when the map and controls leave two lines.
      if (name === "陈嘉庚雕像" || name === "陈嘉庚铜像") {
        const person = document.createElement("span");
        person.textContent = "陈嘉庚";
        person.style.whiteSpace = "nowrap";
        label.replaceChildren(person, name.slice(3));
      } else label.textContent = name;
    }
    const roadGrade = Math.round(
      100 * this.g.groundGrade(this.g.subject.yaw) * (this.g.speed < 0 ? -1 : 1),
    );
    const gradeLabel =
      Math.abs(roadGrade) >= 3 && Math.abs(this.g.speed) > 0.2
        ? (roadGrade > 0 ? "上坡 " : "下坡 ") + Math.abs(roadGrade) + "%"
        : "";
    text(
      "english",
      (falling
        ? this.g.approachingBridge
          ? this.g.waitingForBus && this.g.touchdownClearance < 4.6
            ? "等待车辆通过"
            : "桥面降落中"
          : this.g.approachingRoof
            ? "屋顶降落中"
            : "降落中"
        : this.g.onRoof
          ? "屋顶步行"
          : flying
            ? biking
              ? "飞翼"
              : "喷气背包"
            : boating
              ? "水上摩托"
              : onFoot ||
                gradeLabel ||
                (this.g.onBridge
                  ? "桥面步行"
                  : biking
                    ? "摩托"
                    : local && local !== closest.name
                      ? "步行"
                      : closest.en.toUpperCase())) +
        (this.g.height > 1 ? "  ·  ↑ " + Math.round(this.g.height) + " m" : ""),
    );
    text("count", this.g.visited.size + " / " + stops.length);
    this.updateRoute();
    const route = this.walk?.guide;
    guide(
      this.g,
      this.goal,
      this.waypoint,
      route,
      !!this.walk && !route && !this.walk.failed,
      sign?.hint,
    );
    // The radar shows no moving traffic. Repaint after a route calculation,
    // a change to the survey or a change in the actual markers.
    const radar = [
      x,
      z,
      this.g.view,
      mode,
      this.g.car.x,
      this.g.car.z,
      completeGrid,
      ...this.g.visited,
    ].join("/");
    if (!route && radar === this.radar && this.g.areas === this.radarAreas) return;
    this.radar = route ? "" : radar;
    this.radarAreas = this.g.areas;
    drawMap(this.g, false, route);
    if (!el("compact").hidden) drawMap(this.g, true, route, true);
  }
  interact = () => {
    const msg = this.g.interact();
    if (msg) this.notify(msg);
    else if (el("notice").textContent === "请先刹车停稳") el("notice").hidden = true;
    this.refresh(performance.now() / 1000);
  };
  private releaseStick() {
    this.pointer = -1;
    this.origin = undefined;
    this.h = this.v = 0;
    this.stick.style.top = "";
    this.knob.style.transform = "";
  }
  clearInput = () => {
    this.releaseStick();
    this.look = undefined;
    this.keys.clear();
    this.clearTaps();
    for (const id of this.holds.keys()) this.release(id);
  };
  jump(point: Point, id = -1) {
    const full = this.menu.open;
    const driving = this.g.driving;
    this.prepareArrival(travelTarget(this.g, point, id), () => {
      if (full ? !this.menu.open : el("compact").hidden) return;
      if (driving !== this.g.driving) return;
      const result = travelTo(this.g, point, id);
      if (!result) {
        const message = "附近没有安全落点，请重新选择陆地";
        if (this.menu.open) el("mapHint").textContent = message;
        else this.notify(message);
        return;
      }
      this.finishTravel(result);
    });
  }
  finishTravel(result: string, goal = -1, destination?: string) {
    this.clearInput();
    this.arrival = destination
      ? { x: this.g.subject.x, z: this.g.subject.z, name: destination }
      : undefined;
    this.selectGoal(goal);
    this.menu.close();
    el("compact").hidden = true;
    this.refresh(performance.now() / 1000);
    this.notify(result);
  }
  // Install the click handler together with the tour. Once the camera is
  // open, "walk from here" never yields to a different scene or input.
  bindGuide({ guideEntries, walkFromScene, stairStarts }: typeof import("./scene-guide")) {
    el("visitSite").onclick = () => {
      const name = (el("placeStudy") as HTMLSelectElement).value;
      const start: Record<string, [Point, number, number]> = {
        陈嘉庚铜像: [chenWalk, chenWalk.yaw, chenWalk.pitch],
        "艺术学院 · 穿楼通道": [artsWalk[0]!, -artsCourt.yaw, 0.05],
        艺术学院: [{ x: 488, z: 466 }, -0.04, -0.31],
        厦门软件园一期: [{ x: 979, z: 477 }, 1.66, -0.15],
        大南校门公交场站: [{ x: -774.268, z: -555.198 }, 2.35, -0.09],
      };
      const entry = guideEntries.get(name)?.entry;
      const angle = Number(el("sceneGuide").dataset.angle);
      const point = entry
        ? walkFromScene(entry, angle)
        : (stairStarts[name] ?? start[name] ?? start[name.split(" · ")[0]!]);
      if (!point) return;
      if (this.g.driving) {
        el("endView").click();
        this.notify("请先下车，再步行出发");
        return;
      }
      const arrived =
        point[0] === chenWalk
          ? this.g.walkTo(chenWalk, chenWalk.yaw, chenWalk.pitch)
          : this.g.teleport(point[0], point[1], point[2]);
      if (arrived) {
        el("endView").click();
        const site = entry?.chapters?.[angle]?.name ?? entry?.name ?? name;
        const tips: Record<string, string> = {
          "艺术学院 · 穿楼通道": "沿通道直走，出楼右转去东区校门",
          芙蓉餐厅: "左侧进一楼。直上二楼，向右折返上三楼，再过连廊。",
          南光餐厅: "进门直走上半层，向右折返到二楼。",
          科学艺术中心: "从西侧广场直上大阶，穿过柱廊到正门。",
          "科学艺术中心 · 二楼侧梯": "从芙蓉路直上南侧楼梯，走到二层门廊。",
          联兴楼: "上平台向右转，沿楼外的折返梯向上。",
        };
        this.finishTravel(tips[site] ?? site + " · 步行出发", -1, entry?.chapters?.[angle]?.name);
      } else {
        el("endView").click();
        this.notify("附近没有步行落点，请换一个视角");
      }
    };
  }
  bindTravel() {
    // An open menu pauses the HUD, so its atlas misses the next radar redraw.
    this.world.addEventListener(
      "districtready",
      () => {
        if (this.menu.open) drawMap(this.g, true, this.walk?.guide);
      },
      { once: true },
    );
    const slopes = el("slopeOpen") as HTMLButtonElement;
    slopes.onclick = async () => {
      slopes.disabled = true;
      try {
        const { openSlopes } = await import("./slope-map");
        if (this.menu.open) openSlopes(this.g, (message) => this.finishTravel(message));
      } catch (error) {
        console.warn(error);
        el("mapHint").textContent = "坡度图载入失败，请重试";
      } finally {
        slopes.disabled = false;
      }
    };
    const visitGate = el("visitGate");
    visitGate.onclick = () => {
      const gate = gates.find((entry) => entry.id === visitGate.dataset.gate);
      if (!gate) return;
      if (this.g.driving) {
        el("endView").click();
        this.notify("请先下车，再步行前往校门");
        return;
      }
      if (this.g.teleport(gatePoint(gate, 0, 4), -gate.yaw)) {
        el("endView").click();
        this.finishTravel(
          gate.id === "baicheng" ? "出校门左转，沿红色台阶上白城天桥" : gate.name + " · 步行出发",
        );
      }
    };
    el("visitDock").onclick = () => {
      if (this.g.driving) {
        this.notify("请先下车，再前往浮桥");
        return;
      }
      this.prepareArrival({ ...dockOrigin, yaw: dockHeading }, () => {
        if (el("viewfinder").hidden || el("visitDock").hidden) return;
        if (this.g.teleport(dockOrigin, dockHeading, 0.35)) {
          el("endView").click();
          this.finishTravel("思源谷水上训练基地 · 向前下水，按 F 腾云");
        }
      });
    };
    for (const [name, path] of [
      ["lingyun", west],
      ["law", east],
    ] as const) {
      el(name).onclick = () => {
        const [x, z] = path[0]!,
          [tx, tz] = path[name === "law" ? 2 : 1]!;
        if (this.g.teleport({ x, z }, Math.atan2(tx - x, z - tz)))
          this.finishTravel("沿橙色路线前往情人谷", 13);
      };
    }
    for (const name of ["compact", "atlas"]) {
      const canvas = el(name) as HTMLCanvasElement;
      if (name === "atlas") previewTravel(canvas, this.g);
      // A click rounds CSS pixels to integers. Keep subpixel release coordinates
      // for the compact map, where one pixel can span several metres.
      let release: PointerEvent | undefined;
      canvas.onpointerup = (e) => {
        release = e;
      };
      canvas.onclick = (event) => {
        const { point, id } = mapSelection(canvas, release ?? event, this.g);
        release = undefined;
        this.jump(point, id);
      };
    }
    el("parked").onclick = () => this.jump(this.g.car);
  }
  openMap = () => {
    if (this.ride?.active) return this.ride.pause();
    if (this.trials?.active) return this.trials.pause();
    this.releaseMouse();
    this.clearInput();
    el("compact").hidden = true;
    el("travelPreview").hidden = true;
    el("parked").hidden = this.g.driving;
    const hint = el("mapHint");
    hint.textContent = this.g.driving
      ? "点击地图，连人带车传送到选中位置"
      : "点地名步行导航，点地图传送。红点是停车处";
    if (this.goal >= 0 || this.waypoint?.navigate) {
      const cancel = document.createElement("button");
      cancel.textContent = "取消导航";
      hint.textContent = this.waypoint?.name ?? stops[this.goal]!.name;
      cancel.onclick = () => {
        this.selectGoal(-1);
        this.menu.close();
        this.notify("已取消导航");
      };
      hint.append(cancel);
    }
    drawMap(this.g, true, this.walk?.guide);
    el("places").replaceChildren(
      ...stops.map((stop, i) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.textContent = i + 1 + "  " + stop.name;
        btn.onclick = () => {
          this.selectGoal(i);
          this.menu.close();
        };
        btn.title = "导航到" + stop.name;
        const jump = document.createElement("button");
        jump.textContent = "传送";
        jump.setAttribute("aria-label", "传送到" + stop.name);
        jump.onclick = () => this.jump(stop, i);
        li.append(btn, jump);
        if (this.g.visited.has(i)) {
          li.className = "done";
          btn.textContent += " ✓";
        }
        return li;
      }),
    );
    el("instructions").textContent = this.mobile
      ? "左手推住摇杆，右手滑动环顾，点摩托或靠近红车点上车。开车时左手转向，右手可在油门和刹车间滑动。摇杆回中，刹停再下车。点腾云起飞，骑摩托时展开飞翼。空中可切换飞翼、背包和视角。右手在上升和下降之间滑动，松开双手悬停。点降落后用摇杆调整落点，松手自动降落，落地前可点复飞。近水自动上艇，水面也可腾云。"
      : (this.canLock
          ? "单击画面锁定鼠标，移动鼠标环顾。按 Esc 释放，再按一次暂停。"
          : "Esc 暂停。") +
        "拖动环顾，C 回正。WASD 移动，Shift 加速，M 小地图。F 腾云，再按 F 开伞。WASD 或方向键调整落点，松手自动降落，落地前可按 F 复飞。B 骑摩托，空中切换飞翼和喷气背包。空格上升，Q 下降，V 切换人称。入水自动上艇。E 上下车，空格刹车。";
    this.refreshOptions();
    this.menu.showModal();
    afterPlayable(() => {
      if (this.menu.open) prepareTravel(this.menu);
    });
    this.menu.scrollTop = 0;
  };
  moveStick = (e: PointerEvent) => {
    const b = this.origin;
    if (!b || this.pointer !== e.pointerId) return;
    const r = b.width * 0.36;
    // Safari reports whole points even when a stick's centre is fractional.
    // Subpixel error on either axis can keep steering or applying throttle.
    const axis = (delta: number) => (Math.abs(delta) < 1 ? 0 : delta / r);
    let dx = axis(e.clientX - b.left - b.width / 2);
    const dy = axis(e.clientY - b.top - b.height / 2);
    // Keep the slightly wider straight-ahead assist for running trials.
    if (
      this.trials?.active &&
      !this.g.driving &&
      !this.g.flying &&
      Math.abs(dx) < 0.04 * Math.abs(dy)
    )
      dx = 0;
    // A rounded centre touch produces small sideways and backward input
    // before a forward drag. Keep follow active until the thumb moves.
    const length = Math.hypot(dx, dy);
    if (this.navigation?.following && length < 0.12) {
      this.h = this.v = 0;
      this.knob.style.transform = "";
      return;
    }
    const mag = Math.max(1, length);
    this.h = dx / mag;
    this.v = -dy / mag;
    this.knob.style.transform = "translate(" + this.h * r + "px," + -this.v * r + "px)";
  };
  refreshOptions() {
    el("appearance").textContent = "换装 · " + outfits[this.g.outfit];
    el("hour").textContent = "时段 · " + ["晴天", "日落", "夜景", "阴天"][this.g.daylight];
  }
  private pressed(...names: string[]) {
    return Number(names.some((name) => this.keys.has(name)));
  }
  private get lateral() {
    return this.pressed("KeyD", "ArrowRight") - this.pressed("KeyA", "ArrowLeft") || this.h;
  }
  private get forward() {
    return this.pressed("KeyW", "ArrowUp", "gas") - this.pressed("KeyS", "ArrowDown") || this.v;
  }
  get steering() {
    return !!(
      this.lateral ||
      this.forward ||
      (this.g.flying && this.pressed("Space", "KeyQ", "rise", "sink"))
    );
  }
  bindKeys() {
    const bike = () => {
      // A held sprint alone has no direction. Use the same axes as the next step.
      this.notify(this.g.toggleBike(!!(this.lateral || this.forward)));
      this.refresh(performance.now() / 1000);
    };
    el("bike").onclick = bike;
    const outfit = () => {
      this.g.outfit = (this.g.outfit + 1) % outfits.length;
      this.menu.close();
      this.refreshOptions();
      this.notify(el("appearance").textContent!);
    };
    const sky = () => {
      this.g.daylight = (this.g.daylight + 1) % 4;
      this.menu.close();
      this.refreshOptions();
      this.notify(el("hour").textContent!);
    };
    el("appearance").onclick = outfit;
    el("hour").onclick = sky;
    for (const id of ["tour", "mapButton", "pause"]) el(id).onclick = this.openMap;
    // The HUD can become visible under a stationary pointer before the
    // first playable frame. Keep actual clicks available throughout.
    afterPlayable(() => {
      for (const [button, group] of [
        ["birdOpen", "bird"],
        ["sportsTour", "bird"],
        ["bike", "moto"],
        ["flight", "flight"],
      ] as const) {
        const prepare = (event: Event) => {
          // A touch pointer enters on contact. Do not queue an imminent
          // vehicle switch behind the district's speculative modules.
          const pressing = event instanceof PointerEvent && event.pointerType === "touch";
          if (canWarm())
            prepareModules(
              group,
              pressing && (group === "moto" || group === "flight") ? "high" : "low",
            );
        };
        el(button).addEventListener("pointerenter", prepare);
        el(button).addEventListener("focus", prepare);
      }
    });
    el("close").onclick = el("resume").onclick = () => this.menu.close();
    el("reset").onclick = () => {
      this.selectGoal(-1);
      this.g.reset();
      this.arrival = undefined;
      this.menu.close();
      this.notify("已返回校门 · 保留打卡记录");
    };
    const feedback = el("feedback") as HTMLDialogElement;
    let ready: Promise<() => void> | undefined;
    el("reportIssue").onclick = async () => {
      if (document.querySelector("dialog[open]")) return;
      this.releaseMouse();
      this.clearInput();
      feedback.showModal();
      try {
        ready ??= import("./feedback").then((m) => m.bindFeedback(feedback));
        const show = await ready;
        if (feedback.open) show();
      } catch {
        ready = undefined;
        feedback.close();
        this.notify("暂时无法打开反馈，请检查网络后重试");
      }
    };
    el("center").onclick = () => this.g.recenter();
    el("enter").onclick = this.interact;
    const flight = () => {
      const notice = this.g.toggleFlight();
      this.notify(this.mobile && this.g.falling ? notice + " · 摇杆调整落点" : notice);
      this.mapTime = -1;
      this.refresh(performance.now() / 1000);
    };
    const perspective = () => this.g.changeView();
    el("flight").onclick = flight;
    el("perspective").onclick = perspective;
    window.onkeydown = (e) => {
      if (!el("viewfinder").hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) {
        if (
          !e.repeat &&
          e.code === "KeyR" &&
          this.trials?.active &&
          document.querySelector("#trialPanel[open]")
        ) {
          e.preventDefault();
          this.trials.retry();
        }
        if (
          this.menu.open &&
          e.code === "KeyM" &&
          !e.repeat &&
          !document.querySelector("#slopeMap[open], #busMap[open], #trialPanel[open]")
        )
          this.menu.close();
        return;
      }
      if (this.ride?.active) return this.ride.key(e);
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyR") {
        if (this.trials?.active) this.trials.retry();
        else el("trialOpen").click();
        return;
      }
      if (this.trials?.active && ["KeyM", "KeyE", "KeyB", "KeyF", "KeyN", "KeyT"].includes(e.code))
        return;
      if (e.code === "KeyP" && !this.trials?.active) return el("albumOpen").click();
      if (e.code === "KeyG") return el("target").click();
      if (e.code === "KeyB") return bike();
      if (e.code === "KeyT") return outfit();
      if (e.code === "KeyN") return sky();
      if (e.code === "KeyF") return flight();
      if (e.code === "KeyV") return perspective();
      this.keys.add(e.code);
      if (e.code === "KeyE") this.interact();
      if (e.code === "KeyC") {
        if (this.navigation) this.navigation.following = false;
        this.g.recenter();
      }
      if (e.code === "KeyM") {
        e.preventDefault();
        el("compact").hidden = !el("compact").hidden;
        if (!el("compact").hidden) {
          this.releaseMouse();
          drawMap(this.g, true, this.walk?.guide, true);
        }
      }
      if (e.code === "Escape") {
        e.preventDefault();
        if (this.mouseLook || this.locked) this.releaseMouse();
        else this.openMap();
      }
    };
    window.onkeyup = (e) => this.keys.delete(e.code);
    const release = () => {
      this.releaseMouse();
      this.clearInput();
      if (this.trials?.active && !document.querySelector("dialog[open]")) this.trials.pause();
      if (this.ride?.active && !document.querySelector("dialog[open]")) this.ride.pause();
    };
    window.onblur = document.onvisibilitychange = release;
    window.addEventListener("pagehide", release);
  }
  bindStick() {
    if (this.mobile)
      matchMedia("(orientation: portrait)").addEventListener("change", this.clearInput);
    this.stick.onpointerdown = (e) => {
      if (this.pointer !== -1) return;
      this.pointer = e.pointerId;
      this.stick.setPointerCapture(this.pointer);
      // A destination or reading prompt can disappear while moving. Pin
      // the visible ring and its input origin together until release.
      this.origin = this.stick.getBoundingClientRect();
      this.stick.style.top = this.origin.top + "px";
      this.moveStick(e);
    };
    this.stick.onpointermove = this.moveStick;
    this.stick.onpointerup =
      this.stick.onpointercancel =
      this.stick.onlostpointercapture =
        (e) => {
          if (e.pointerId === this.pointer) this.releaseStick();
        };
    const hold = (id: string, pointer: number) => {
      this.holds.set(id, pointer);
      this.keys.add(id);
      el(id).classList.add("held");
    };
    const heldBy = (pointer: number) => {
      for (const [id, owner] of this.holds) if (owner === pointer) return id;
    };
    const pairs = { boost: "gas", gas: "boost", rise: "sink", sink: "rise" };
    for (const [id, opposite] of Object.entries(pairs)) {
      const btn = el(id);
      btn.onpointerdown = (e) => {
        if (this.holds.has(id)) return;
        btn.setPointerCapture(e.pointerId);
        hold(id, e.pointerId);
      };
      // Capture stays on the original button for the entire gesture.
      // Switch only on entering its partner, never in the gap between them.
      const vertical = id === "rise" || id === "sink";
      btn.onpointermove = (e) => {
        if (e.pointerType !== "touch") return;
        if (vertical ? !this.g.flying || this.g.falling : !this.g.driving) return;
        const active = heldBy(e.pointerId);
        if (!active) return;
        const next = active === id ? opposite : id;
        if (document.elementFromPoint(e.clientX, e.clientY) !== el(next)) return;
        this.release(active);
        if (!this.holds.has(next)) hold(next, e.pointerId);
      };
      btn.onpointerup =
        btn.onpointercancel =
        btn.onlostpointercapture =
          (e) => {
            const active = heldBy(e.pointerId);
            if (active) this.release(active);
          };
    }
  }
  bindLook() {
    const turn = (yaw: number, tilt: number) => {
      this.g.view += yaw;
      const pitch = this.g.pitch + tilt;
      this.g.pitch = this.g.flying
        ? Math.max(-orbitLimit, Math.min(orbitLimit, pitch))
        : Math.max(-0.7, Math.min(0.85, pitch));
      this.g.manualView = 1.8;
    };
    const denied = () => {
      if (this.mouseLook !== "requesting") return;
      this.mouseLook = undefined;
      this.notify("鼠标未锁定，可拖动画面环顾");
    };
    document.onpointerlockerror = denied;
    document.onpointerlockchange = () => {
      // An exit from the map may be delivered during the next press or
      // permission request. Only an established lock ends on that notification.
      if (this.locked) {
        this.look = undefined;
        if (this.mouseLook) this.mouseLook = "active";
        else this.releaseMouse(); // A menu or Esc cancelled a pending grant.
      } else if (this.mouseLook === "active") this.mouseLook = undefined;
      const hint = document.getElementById("lookHint");
      if (hint) hint.innerHTML = this.lookHint;
    };
    this.world.onmousemove = (e) => {
      if (this.mouseLook && this.locked) turn(e.movementX * 0.003, e.movementY * 0.003);
    };
    let click = false;
    this.world.onpointerdown = (e) => {
      if (this.look || this.locked || !el("viewfinder").hidden) return;
      click = this.canLock && e.pointerType === "mouse" && e.button === 0 && e.isPrimary;
      this.look = e;
      this.world.setPointerCapture(e.pointerId);
    };
    this.world.onpointermove = (e) => {
      if (e.pointerId !== this.look?.pointerId) return;
      const dx = e.clientX - this.look.clientX;
      const dy = e.clientY - this.look.clientY;
      // A drag pans the scene. Only a stationary click enters mouse look.
      if (click && Math.hypot(dx, dy) < 4) return;
      click = false;
      turn(-dx * 0.0075, dy * 0.005);
      this.look = e;
    };
    this.world.onpointerup = async (e) => {
      if (e.pointerId !== this.look?.pointerId || !click || this.mouseLook) return;
      if (!el("compact").hidden || !el("viewfinder").hidden) return;
      this.mouseLook = "requesting";
      try {
        await this.world.requestPointerLock();
        if (this.mouseLook && this.locked) this.mouseLook = "active";
      } catch {
        denied();
      }
    };
    this.world.onlostpointercapture = (e) => {
      if (e.pointerId === this.look?.pointerId) this.look = undefined;
    };
  }
  private steady = matchMedia("(prefers-reduced-motion: reduce)");
  listen() {
    el("target").onclick = () => {
      if (this.trials?.active || this.ride?.active) return;
      if (el("target").dataset.route === "inscription") return this.readInscription?.();
      const walk = this.navigation;
      if (!walk?.aim) return;
      walk.toggleFollow();
      this.notify(
        walk.following
          ? this.mobile
            ? "向前推摇杆沿路走，左右转向可退出"
            : "按住 W 沿路走，左右转向可退出"
          : "已恢复自由转向",
      );
      this.mapTime = -1;
    };
    this.bindTravel();
    this.bindKeys();
    this.bindStick();
    this.bindLook();
    document.body.classList.toggle("mobile", this.mobile);
    el("hud").hidden = false;
    el("status").hidden = true;
    this.refresh(0);
    if (new URLSearchParams(location.search).get("feedback") === "1") el("reportIssue").click();
    return (dt: number, time: number) => {
      if (document.querySelector("dialog[open]") || document.hidden) return false;
      if (this.ride?.active) {
        this.ride.advance(dt);
        return true;
      }
      const x = this.lateral;
      const y = this.forward;
      const sprint = !!this.pressed("ShiftLeft", "ShiftRight", "boost");
      const lift = this.pressed("Space", "rise") - this.pressed("KeyQ", "sink");
      const brake = !!this.pressed("Space", "boost");
      const guided = this.trials?.active
        ? undefined
        : this.navigation?.steer(x, y, dt, this.steady.matches);
      // Subdivide slow frames to prevent tunneling through walls on mobile GPUs.
      // Ignore subtraction residue. A zero-distance tick cancels running.
      while (dt > 1e-8) {
        const step = Math.min(1 / 60, dt);
        const i = this.g.tick(step, guided?.x ?? x, guided?.y ?? y, sprint, brake, lift);
        if (this.trials?.active) {
          if (this.trials.step(step)) break;
        } else if (i !== -1)
          this.notify(
            this.g.visited.size === stops.length
              ? `全部打卡完成 · ${gameTitle}`
              : "已打卡 · " + stops[i]!.name,
          );
        dt -= step;
      }
      this.refresh(time);
      return true;
    };
  }
}
export function controls(
  game: Game,
  prepareArrival: PrepareArrival,
  district: () => Promise<unknown>,
) {
  const input = new Input(game, prepareArrival, district);
  return {
    input,
    advance: input.listen(),
    arrived: input.finishTravel.bind(input),
    bindGuide: input.bindGuide.bind(input),
    followPoint: input.followPoint,
  };
}
