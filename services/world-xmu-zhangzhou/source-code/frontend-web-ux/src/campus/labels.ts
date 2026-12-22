import { icon } from "../icons";
import { el } from "../elements";
import { type Point, distance } from "../survey";
import type { Journey } from "../journey";
import { landmarks, type Entry } from "./catalog";
import type { CampusCamera } from "./camera";
import type { Layers } from "./model";

type Rect = { left: number; right: number; top: number; bottom: number };
export class Labels {
  private player = document.createElement("div");
  private pins: HTMLButtonElement[] = [];
  private controls: Rect[] = [];
  private compact = false;
  private order = landmarks.slice().sort((a, b) => priority(a) - priority(b));
  private route = document.querySelectorAll("#trail path");
  constructor(
    private journey: Journey,
    select: (p: Entry) => void,
  ) {
    this.player.id = "player";
    this.player.innerHTML = icon("arrow");
    const marks = el("#marks");
    marks.append(this.player);
    for (const p of this.order) {
      const mark = document.createElement("button");
      mark.innerHTML = "<span>" + p.name + "</span>";
      mark.setAttribute("aria-label", p.name);
      mark.onclick = () => select(p);
      this.pins.push(mark);
      marks.append(mark);
    }
  }
  // Re-read layout only on selection, layer, font or viewport changes.
  layout() {
    this.compact = matchMedia("(max-width:850px),(max-height:510px)").matches;
    this.controls = [
      "#campus-head",
      "#views",
      "#pickers",
      "#layers",
      "#zoom",
      "#selected",
      "#summary",
      "#credit",
      "#sheet-note",
    ]
      .map((s) => el(s).getBoundingClientRect())
      .filter((r) => r.width > 0);
  }
  paint(
    view: CampusCamera,
    layers: Layers,
    selected: Entry | undefined,
    line: Point[] | undefined,
  ) {
    const { eye, nav, stamps } = this.journey;
    const project = (p: Point) =>
      view.project(p, nav.land.elevation(p.x, p.z) * (layers.cut ? 0.015 : 1));
    const here = project(eye);
    const forward = view.project(
      { x: eye.x + Math.sin(eye.yaw), z: eye.z - Math.cos(eye.yaw) },
      nav.land.elevation(eye.x, eye.z) * (layers.cut ? 0.015 : 1),
    );
    Object.assign(this.player.style, { left: here.x + "px", top: here.y + "px" });
    this.player.querySelector("svg")!.style.transform =
      "rotate(" + Math.atan2(forward.x - here.x, here.y - forward.y) + "rad)";
    const trace = line?.length ? [here, ...line.map(project)] : [];
    const path = trace
      .map(({ x, y }, i) => (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2))
      .join(" ");
    for (const stroke of this.route)
      if (stroke.getAttribute("d") !== path) stroke.setAttribute("d", path);
    const labels = [
      ...this.controls,
      { left: here.x - 16, right: here.x + 16, top: here.y - 16, bottom: here.y + 16 },
    ];
    const fits = (r: Rect) =>
      r.left > 4 &&
      r.right < innerWidth - 4 &&
      r.top > 4 &&
      r.bottom < innerHeight - 4 &&
      !labels.some(
        (q) =>
          r.left < q.right + 4 &&
          r.right > q.left - 4 &&
          r.top < q.bottom + 5 &&
          r.bottom > q.top - 5,
      );
    const first = this.order.findIndex((p) => p === selected);
    for (let j = -1; j < this.order.length; j++) {
      if (j === first) continue;
      const i = j < 0 ? first : j;
      const p = this.order[i]!,
        b = this.pins[i]!;
      const active = p === selected;
      if (
        !layers.labels ||
        (!active &&
          ((!layers.color && priority(p) > 1 && view.frame.scale < 1.4) ||
            (this.compact && priority(p) > 2 && view.frame.scale < 0.38)))
      ) {
        b.hidden = true;
        continue;
      }
      const at = p.wing ? view.project(p, p.wing.h + p.wing.rise) : project(p);
      const half = (p.name.length * (this.compact ? 12 : 14) + 40) / 2;
      const gap = distance(eye, p) * view.frame.scale < 32 ? 26 : 10;
      const tall = this.compact ? 30 : 33;
      const upper = {
        left: at.x - half,
        right: at.x + half,
        top: at.y - gap - tall,
        bottom: at.y - gap,
      };
      const lower = { ...upper, top: at.y + gap, bottom: at.y + gap + tall };
      const point = { left: at.x - 9, right: at.x + 9, top: at.y - 9, bottom: at.y + 9 };
      const box = fits(upper) ? upper : fits(lower) ? lower : fits(point) ? point : undefined;
      b.hidden = !box;
      if (!box) continue;
      labels.push(box);
      b.classList.toggle("dot", box === point);
      b.classList.toggle("below", box === lower);
      b.classList.toggle("ticket", stamps.has(p.place!.id));
      b.classList.toggle("picked", active);
      Object.assign(b.style, {
        left: at.x + "px",
        top: (box === point ? at.y : box === lower ? box.top : box.bottom) + "px",
      });
    }
  }
}
function priority(p: Entry) {
  switch (p.place?.id) {
    case "library":
      return 0;
    case "gate":
      return 1;
    case "lake":
    case "north":
    case "south":
      return 2;
    default:
      return 3;
  }
}
