/** @jsxImportSource ../../shared/dom */
import { distance, type Game } from "./game";
import { map, type Outline } from "./geography";
import { lines, platforms, type Line, type PlatformId } from "./transit-lines";
import type { Kerb } from "./transit-path";
import { waitingPoint } from "./transit-platform";
import type { ShowTickets } from "./ride-stops";
import type { Transit } from "./transit";
import "./transit-map.css";

function Panel() {
  return (
    <dialog id="busMap" aria-labelledby="busHeading">
      <div className="busHeader">
        <div>
          <h2 id="busHeading">思明公交</h2>
          <p id="busIntro"></p>
        </div>
        <button id="busClose" aria-label="关闭公交图">
          ×
        </button>
      </div>
      <div className="busSelect">
        <select id="busPlatform" aria-label="选择公交站台"></select>
        <select id="busLine" aria-label="选择公交线路"></select>
      </div>
      <div className="busBody">
        <div className="busPlot">
          <canvas
            id="busNetwork"
            width="1440"
            height="816"
            aria-label="思明校区周边公交站点，可点选站台"
          ></canvas>
          <p>黄圈为本站，蓝点为你的位置，白点为模拟车辆。</p>
        </div>
        <section>
          <h3 id="busName"></h3>
          <p id="busHeadingTo"></p>
          <div id="busServices" aria-label="本站线路"></div>
        </section>
      </div>
      <div className="busFooter">
        <p id="busStatus" role="status"></p>
        <button id="busRide" aria-haspopup="dialog">
          乘车
        </button>
        <button id="busGo">步行到站</button>
      </div>
      <p className="busNote">
        游戏演示包含高峰和节假日线路。站位及区间走向为估算，出行请查厦门公交公告。© OpenStreetMap
        贡献者
      </p>
    </dialog>
  );
}

const title = (l: Line) => l.number + (l.service === "常规" ? "" : " · " + l.service);
const label = (s: Kerb) => platforms[s.id][0] + " · " + platforms[s.id][1];

export function openTransit(
  game: Game,
  t: Transit,
  arrived: (message: string, goal?: number, destination?: string) => void,
  tickets: ShowTickets,
) {
  const panel = Panel() as HTMLDialogElement;
  document.body.append(panel);
  const el = (id: string) => panel.querySelector<HTMLElement>("#" + id)!;
  const canvas = el("busNetwork") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  const stop = el("busPlatform") as HTMLSelectElement;
  const line = el("busLine") as HTMLSelectElement;
  const services = el("busServices");
  const status = el("busStatus");
  const stations = [...t.stops.values()].sort(
    (a, b) => distance(a, game.subject) - distance(b, game.subject),
  );
  const routes = lines.filter((l) => l.service !== "限行绕行");
  const stationCount = new Set(stations.map((p) => platforms[p.id][0])).size;
  el("busIntro").textContent =
    stationCount + " 站 · " + stations.length + " 个站台 · " + routes.length + " 条线路";
  let selected = stations[0]!;
  let focus: Line | undefined;
  const px = (x: number) => (x + 1950) * 0.422;
  const pz = (z: number) => (z + 1110) * 0.422;
  function paint() {
    ctx.fillStyle = "#18445a";
    ctx.fillRect(0, 0, 1440, 816);
    function path(p: Outline, fill?: string) {
      ctx.beginPath();
      for (const [x, z] of p) ctx.lineTo(px(x), pz(z));
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      } else ctx.stroke();
    }
    path(map.land, "#224d48");
    for (const [, p] of map.water) path(p, "#18445a");
    for (const [, , p] of map.buildings) path(p, "#38605b");
    ctx.strokeStyle = "#49706c";
    ctx.lineWidth = 1.9;
    for (const [, w, , p] of map.roads) if (w >= 4) path(p);
    const active = (l: Line) => (focus ? focus === l : selected.services.some((s) => s.line === l));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const emphasis of [false, true])
      for (const r of t.routes) {
        if (active(r.line) !== emphasis || (!emphasis && r.line.service === "限行绕行")) continue;
        ctx.strokeStyle = emphasis ? "#7cf0c2" : "#528c87";
        ctx.lineWidth = emphasis ? 5.5 : 3.5;
        if (r.line.service === "限行绕行") ctx.setLineDash([9, 9]);
        ctx.beginPath();
        for (const p of r.points) ctx.lineTo(px(p.x), pz(p.z));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    function dot(p: { x: number; z: number }, r: number, color: string) {
      ctx.fillStyle = color;
      ctx.strokeStyle = "#102e38";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px(p.x), pz(p.z), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    for (const p of stations)
      dot(p, 8, p.services.some((s) => active(s.line)) ? "#8ff1cb" : "#688e90");
    for (const b of t.fleet.buses) if (!b.away && active(b.track.line)) dot(b.pose, 6, "#fff");
    dot(game.subject, 15, "#419bff");
    dot(selected, 19, "#ffd16a");
    dot(selected, 7, "#183744");
    ctx.font = 'bold 30px system-ui,"PingFang SC",sans-serif';
    const name = platforms[selected.id][0];
    const w = ctx.measureText(name).width;
    const x = Math.max(20, Math.min(1418 - w, px(selected.x) - w / 2));
    const z = pz(selected.z) + (pz(selected.z) > 74 ? -33 : 57);
    ctx.strokeStyle = "#143244";
    ctx.lineWidth = 9;
    ctx.strokeText(name, x, z);
    ctx.fillStyle = "#fff1c2";
    ctx.fillText(name, x, z);
    ctx.fillStyle = "#d7eee6";
    ctx.font = "bold 25px system-ui";
    ctx.fillText("↑ 北", 1340, 52);
  }
  function choose(p: Kerb, route?: Line) {
    selected = p;
    focus = route;
    const subset = route
      ? stations.filter((s) => s.services.some((a) => a.line === route))
      : stations;
    stop.replaceChildren(...subset.map((s) => new Option(label(s), s.id)));
    stop.value = selected.id;
    line.value = route ? String(lines.indexOf(route)) : "";
    const [name, towards] = platforms[p.id];
    el("busName").textContent = name;
    el("busHeadingTo").textContent = towards;
    services.replaceChildren(
      ...p.services.map(({ line: l, to }) => {
        const b = document.createElement("button");
        b.setAttribute("aria-pressed", String(l === route));
        const n = document.createElement("strong");
        n.textContent = l.number;
        const dir = document.createElement("span");
        dir.textContent = "往" + to;
        if (l.service !== "常规") {
          const kind = document.createElement("small");
          kind.textContent = l.service;
          dir.append(kind);
        }
        b.append(n, dir);
        b.onclick = () => choose(p, route === l ? undefined : l);
        return b;
      }),
    );
    el("busRide").hidden = !t.routes.some(
      (r) =>
        r.line.service !== "限行绕行" &&
        (!route || r.line === route) &&
        r.calls.some((call, i) => call.id === p.id && (r.loop || i + 1 < r.calls.length)),
    );
    const count = t.fleet.buses.filter((b) => b.track.line === route).length;
    status.textContent = route
      ? count
        ? title(route) + " · " + count + " 辆车轮班，选站查看沿途站台"
        : "限行时绕行，演示按正常线路运行"
      : "直线 " + Math.round(distance(p, game.subject)) + " 米 · 汽车留在原地";
    paint();
  }
  line.add(new Option("全部线路", ""));
  for (const l of lines) line.add(new Option(title(l), String(lines.indexOf(l))));
  line.onchange = () => {
    const route = line.value === "" ? undefined : lines[Number(line.value)];
    const serves = (s: Kerb) => s.services.some((v) => v.line === route);
    choose(!route || serves(selected) ? selected : stations.find(serves)!, route);
  };
  stop.onchange = () => choose(t.stops.get(stop.value as PlatformId)!, focus);
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * canvas.width) / r.width,
      z = ((e.clientY - r.top) * canvas.height) / r.height;
    const dist = (s: Kerb) => Math.hypot(px(s.x) - x, pz(s.z) - z);
    const candidates = stations.filter((s) => dist(s) < 47).sort((a, b) => dist(a) - dist(b));
    let p = candidates[0];
    if (!p) return;
    if (p === selected && candidates[1] && platforms[p.id][0] === platforms[candidates[1].id][0])
      p = candidates[1];
    choose(p, p.services.some((s) => s.line === focus) ? focus : undefined);
  };
  el("busRide").onclick = () => tickets(selected.id, focus?.number);
  el("busGo").onclick = () => {
    for (const sign of [1, -1]) {
      const { point, yaw } = waitingPoint(selected, sign);
      if (!game.walkTo(point, yaw)) continue;
      panel.close();
      const station = platforms[selected.id][0];
      arrived("已步行到 " + station, -1, station.endsWith("站") ? station : station + "站");
      return;
    }
    status.textContent = "站旁暂时没有安全落点，请稍后重试";
  };
  el("busClose").onclick = () => panel.close();
  panel.onclose = () => panel.remove();
  choose(selected);
  panel.showModal();
}
