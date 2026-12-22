/** @jsxImportSource ../../shared/dom */
import { distance, clamp, stops, type Game, type Point } from "./game";
import { haibinLots } from "./haibin-lots";
import { academics, residencePlan, staffPlan, blockOutline } from "./east-plan";
import { map, distanceToSegment } from "./geography";
import { grid, gridHeights } from "./heightmap";
import { grade, surveySlopes, uphill, type Slope } from "./slope-survey";
import "./slope-map.css";

// Built on demand, after the full-height grid has replaced the gate tiles.
const roads = surveySlopes();
const hills = roads.filter((r) => r.small && r.area !== "周边");
const areas = [...new Set(hills.map((r) => r.area))];
const lots = [...residencePlan, ...staffPlan, ...haibinLots, ...academics].map(blockOutline);
const palette = ["#96cfbd", "#f5da75", "#ff9652", "#fa615b"];
const ink = (value: number) =>
  palette[Math.abs(value) < 3 ? 0 : Math.abs(value) < 6 ? 1 : Math.abs(value) < 10 ? 2 : 3]!;
function centre(r: Slope) {
  const mid = (r.points.length - 1) / 2;
  const a = r.points[Math.floor(mid)]!,
    b = r.points[Math.ceil(mid)]!;
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}
const near = (a: Point, b: Point, p: Point) => distanceToSegment(p.x, p.z, [a.x, a.z], [b.x, b.z]);

function relief() {
  const tile = document.createElement("canvas");
  const { cols, rows, step } = grid,
    stride = cols + 1;
  tile.width = cols;
  tile.height = rows;
  const ctx = tile.getContext("2d")!;
  const data = ctx.createImageData(cols, rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * stride + i,
        y = gridHeights[k]!;
      const east = (gridHeights[k + 1]! - y) / step;
      const south = (gridHeights[k + stride]! - y) / step;
      const light = clamp((east + south) * 0.55, -0.45, 0.55);
      const value = Math.min(1, y / 82);
      const contour =
        Math.floor(y / 8) !== Math.floor(gridHeights[k + stride]! / 8) ||
        Math.floor(y / 8) !== Math.floor(gridHeights[k + 1]! / 8);
      const shade = 1 + light - (contour ? 0.14 : 0);
      const t = (j * cols + i) * 4;
      data.data[t] = (32 + value * 41) * shade;
      data.data[t + 1] = (78 + value * 43) * shade;
      data.data[t + 2] = (73 + value * 17) * shade;
      data.data[t + 3] = 255;
    }
  ctx.putImageData(data, 0, 0);
  return tile;
}

let base: HTMLCanvasElement | undefined;
function overview(area: string, width: number, height: number) {
  if (!area) return { center: { x: 0, z: -130 }, scale: Math.min(width / 2820, height / 1560) };
  const points = hills.filter((h) => h.area === area).flatMap((h) => h.points);
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    north = Math.min(...zs),
    south = Math.max(...zs);
  return {
    center: { x: (left + right) / 2, z: (north + south) / 2 },
    scale: Math.min(width / (right - left + 180), height / (south - north + 140)),
  };
}
function plot(
  c: CanvasRenderingContext2D,
  selected: Slope,
  focus: boolean,
  game: Game,
  area: string,
) {
  const { width, height } = c.canvas;
  const { center, scale } = focus
    ? { center: centre(selected), scale: Math.min(9, height / (selected.length + 56)) }
    : overview(area, width, height);
  const x = (v: number) => width / 2 + (v - center.x) * scale;
  const z = (v: number) => height / 2 + (v - center.z) * scale;
  c.fillStyle = "#164861";
  c.fillRect(0, 0, width, height);
  c.save();
  c.translate(x(0), z(0));
  c.scale(scale, scale);
  function polygon(points: [number, number][]) {
    c.beginPath();
    for (const [a, b] of points) c.lineTo(a, b);
    c.closePath();
  }
  polygon(map.land);
  c.clip();
  c.drawImage((base ??= relief()), grid.x, grid.z, grid.step * grid.cols, grid.step * grid.rows);
  c.fillStyle = "#16617a";
  for (const [, ring] of map.water) {
    polygon(ring);
    c.fill();
  }
  c.fillStyle = "#0e343bbf";
  for (const [, , ring] of map.buildings) {
    polygon(ring);
    c.fill();
  }
  for (const ring of lots) {
    polygon(ring);
    c.fill();
  }
  c.restore();
  c.lineJoin = c.lineCap = "round";
  const line = (a: Point, b: Point, color: string, w: number) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x(a.x), z(a.z));
    c.lineTo(x(b.x), z(b.z));
    c.stroke();
  };
  for (const r of roads) {
    c.globalAlpha = area && r.area !== area ? 0.23 : r.area === "周边" ? 0.38 : 1;
    const w = (r.small ? 5.5 : 3.1) * (focus ? 1.8 : 1);
    if (r.steps) c.setLineDash([4, 5]);
    for (let i = 0; i < r.grades.length; i++) {
      const a = r.points[i]!,
        b = r.points[i + 1]!;
      line(a, b, r.steps ? "#edeaff" : ink(r.grades[i]!), w);
    }
    if (r.steps) c.setLineDash([]);
  }
  c.globalAlpha = 1;
  function mark(p: Point, r: number, fill: string) {
    c.beginPath();
    c.arc(x(p.x), z(p.z), r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#092e38";
    c.stroke();
  }
  // Put labels in the quieter space around the campus landmarks.
  c.font = "600 26px system-ui";
  c.textAlign = "center";
  c.lineWidth = 6;
  for (const [index, dx, dz] of [
    [8, 20, -48],
    [1, -12, 36],
    [13, 0, -98],
    [10, -75, 47],
    [15, 32, 59],
    [17, 32, -25],
    [18, 68, 74],
    [0, -60, -38],
  ] as const) {
    const t = stops[index]!;
    const tx = x(t.x) + dx,
      tz = z(t.z) + dz;
    if (
      tx < 64 ||
      tx > width - 64 ||
      tz < 34 ||
      tz > height - 20 ||
      Math.hypot(tx - width / 2, tz - height / 2) < (focus ? 92 : 0)
    )
      continue;
    c.strokeStyle = "#11363d";
    c.fillStyle = "#f0f8ea";
    c.strokeText(t.name, tx, tz);
    c.fillText(t.name, tx, tz);
  }
  mark(game.subject, 10, "#64dfff");
  const { points, foot, top } = uphill(selected);
  for (const edge of [true, false])
    for (let i = 1; i < points.length; i++) {
      line(points[i - 1]!, points[i]!, edge ? "#062529" : "#fff", edge ? 18 : 10);
    }
  mark(foot, 11, "#fff");
  if (focus || distance(foot, top) * scale > 24) mark(top, 10, "#ffb34c");
  if (!focus) {
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x(centre(selected).x), z(centre(selected).z), 27, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = "#fff";
  c.font = "bold 23px system-ui";
  c.fillText("↑ 北", width - 64, 43);
  const metres = scale > 4 ? 25 : scale > 2 ? 50 : scale > 1 ? 100 : 200;
  const unit = metres * scale;
  c.strokeStyle = "#fff";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(36, height - 28);
  c.lineTo(36 + unit, height - 28);
  c.stroke();
  c.font = "22px system-ui";
  c.textAlign = "left";
  c.fillText(metres + " m", 36, height - 40);
  return (u: number, v: number) => ({
    x: center.x + (u - width / 2) / scale,
    z: center.z + (v - height / 2) / scale,
  });
}

function chart(c: CanvasRenderingContext2D, slope: Slope) {
  const { points, foot, top } = uphill(slope);
  const { width, height } = c.canvas;
  const heights = points.map((p) => p.y);
  const lo = Math.min(...heights),
    hi = Math.max(...heights),
    range = Math.max(hi - lo, 0.7);
  c.clearRect(0, 0, width, height);
  const x = (s: number) => 13 + (Math.abs(s - foot.s) / slope.length) * (width - 26);
  const y = (level: number) => height - 12 - ((level - lo) / range) * (height - 24);
  const fill = c.createLinearGradient(0, 0, 0, height);
  fill.addColorStop(0, "#f8d6816b");
  fill.addColorStop(1, "#f8d68100");
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x(foot.s), height);
  for (const p of points) c.lineTo(x(p.s), y(p.y));
  c.lineTo(x(top.s), height);
  c.closePath();
  c.fill();
  c.lineCap = "round";
  c.lineWidth = 6;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!;
    c.strokeStyle = ink(grade(a, b));
    c.beginPath();
    c.moveTo(x(a.s), y(a.y));
    c.lineTo(x(b.s), y(b.y));
    c.stroke();
  }
  for (const p of [foot, top]) {
    c.fillStyle = p === foot ? "#fff" : "#ffb34c";
    c.beginPath();
    c.arc(x(p.s), y(p.y), 9, 0, Math.PI * 2);
    c.fill();
  }
}

function Panel() {
  return (
    <dialog id="slopeMap" aria-labelledby="slopeTitle">
      <div className="slopeHeading">
        <div>
          <h2 id="slopeTitle">校园坡度图</h2>
          <p>
            思明校区 · <span id="hillIndex"></span>
          </p>
        </div>
        <button id="slopeZoom"></button>
        <button id="slopeClose" aria-label="关闭坡度图">
          ×
        </button>
      </div>
      <div className="slopeRegion">
        <select id="slopeArea" aria-label="选择片区">
          <option value="">全校</option>
        </select>
        <span id="slopeStats"></span>
      </div>
      <div className="slopePane">
        <canvas width="1440" height="810" id="slopePlan" aria-label="选择道路查看坡度"></canvas>
      </div>
      <div className="slopeLegend">
        <span>低于 3%</span>
        <span>3–6%</span>
        <span>6–10%</span>
        <span>10% 以上</span>
        <span>台阶</span>
      </div>
      <div className="slopeReadout">
        <div aria-live="polite">
          <strong id="slopePlace"></strong>
          <p id="slopeNumbers"></p>
        </div>
        <div className="slopeChart">
          <span id="slopeLow"></span>
          <canvas
            width="400"
            height="82"
            id="slopeProfile"
            aria-label="从低处到高处的道路纵断面"
          ></canvas>
          <span id="slopeHigh"></span>
        </div>
      </div>
      <div className="slopeActions">
        <button id="prevSlope">上一段</button>
        <button id="nextSlope">下一段</button>
        <button id="slopeGo">到坡脚</button>
      </div>
      <p id="slopeHelp" role="status"></p>
      <p className="slopeNote">
        小土坡按约 10 米一段筛选，坡度 ≥ 3%，连续高差 0.5 至不足 5 米。高度为游戏估算。©
        OpenStreetMap 贡献者
      </p>
    </dialog>
  );
}

export function openSlopes(game: Game, arrived: (message: string) => void) {
  const panel = Panel() as HTMLDialogElement;
  document.body.append(panel);
  const el = (id: string) => panel.querySelector<HTMLElement>("#" + id)!;
  const plan = el("slopePlan") as HTMLCanvasElement;
  const profile = el("slopeProfile") as HTMLCanvasElement;
  const area = el("slopeArea") as HTMLSelectElement;
  for (const name of areas) area.add(new Option(name, name));
  let filtered = hills;
  let zoom = false;
  let selected = hills.reduce((a, b) =>
    distance(game.subject, centre(b)) < distance(game.subject, centre(a)) ? b : a,
  );
  let project: (x: number, y: number) => Point;
  const go = el("slopeGo") as HTMLButtonElement;
  const help = el("slopeHelp");
  function choose(road: Slope) {
    selected = road;
    if (area.value && area.value !== road.area) {
      area.value = "";
      filtered = hills;
      zoom = false;
    }
    const metres = filtered.reduce((total, h) => total + h.length, 0);
    el("slopeStats").textContent =
      filtered.length +
      " 段 · " +
      (metres / 1000).toFixed(2) +
      " km · " +
      filtered.filter((r) => r.walkOnly).length +
      " 段步行道";
    project = plot(plan.getContext("2d")!, road, zoom, game, area.value);
    chart(profile.getContext("2d")!, road);
    const { foot, top } = uphill(road);
    const stop = stops.reduce((a, b) => (distance(foot, b) < distance(foot, a) ? b : a));
    const kind = road.steps ? "台阶" : road.small ? "小土坡" : road.peak < 3 ? "缓路" : "坡道";
    const index = filtered.indexOf(road);
    el("hillIndex").textContent =
      index < 0 ? filtered.length + " 段小土坡" : "小土坡 " + (index + 1) + " / " + filtered.length;
    el("slopePlace").textContent = road.area + " · " + stop.name + "附近 · " + kind;
    el("slopeNumbers").textContent =
      Math.round(road.length) +
      " m　高差 " +
      Math.abs(road.rise).toFixed(1) +
      " m　最陡 " +
      road.peak.toFixed(1) +
      "%";
    el("slopeLow").textContent = foot.y.toFixed(1) + " m";
    el("slopeHigh").textContent = top.y.toFixed(1) + " m";
    el("slopeZoom").textContent = zoom ? (area.value ? "查看片区" : "查看全校") : "放大路段";
    const park = road.walkOnly && game.driving;
    go.textContent = park ? "停车后步行前往" : road.peak < 3 ? "到路段起点" : "到坡脚";
    const mode = road.steps ? "台阶" : road.walkOnly ? "步行道" : "车行道";
    help.textContent = park
      ? mode + " · 汽车会留在原地，可从地图回到车旁。"
      : mode + " · 点选道路看高差，白点为起点，蓝点为当前位置。";
  }
  const cycle = (delta: number) => {
    const index = roads.indexOf(selected);
    for (let i = 1; i <= roads.length; i++) {
      const road = roads[(index + delta * i + roads.length) % roads.length]!;
      if (filtered.includes(road)) return choose(road);
    }
  };
  area.onchange = () => {
    filtered = area.value ? hills.filter((h) => h.area === area.value) : hills;
    zoom = false;
    choose(
      filtered.includes(selected)
        ? selected
        : filtered.reduce((a, b) =>
            distance(game.subject, centre(b)) < distance(game.subject, centre(a)) ? b : a,
          ),
    );
  };
  plan.onclick = (e) => {
    const rect = plan.getBoundingClientRect();
    const point = project(
      ((e.clientX - rect.left) * plan.width) / rect.width,
      ((e.clientY - rect.top) * plan.height) / rect.height,
    );
    let best = zoom ? 24 : 65,
      hit: Slope | undefined;
    for (const r of roads)
      for (let i = 1; i < r.points.length; i++) {
        const d = near(r.points[i - 1]!, r.points[i]!, point);
        if (d < best) {
          best = d;
          hit = r;
        }
      }
    if (hit) choose(hit);
    else help.textContent = "此处未标出道路。请点选有颜色的路段。";
  };
  el("nextSlope").onclick = () => cycle(1);
  el("prevSlope").onclick = () => cycle(-1);
  el("slopeZoom").onclick = () => {
    zoom = !zoom;
    choose(selected);
  };
  el("slopeClose").onclick = () => panel.close();
  go.onclick = () => {
    const { foot, yaw } = uphill(selected);
    if (!(selected.walkOnly ? game.walkTo(foot, yaw) : game.teleport(foot, yaw))) {
      help.textContent = "附近没有安全落点，请选择其他路段。";
      return;
    }
    panel.close();
    arrived(distance(game.subject, foot) > 1 ? "已移至路段附近的安全位置" : "沿前方道路探索高差");
  };
  panel.onclose = () => panel.remove();
  choose(selected);
  panel.showModal();
}
