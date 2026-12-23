import { byId, write } from "./ui";
import { distance, bearing, formatDistance, options, type Point, type Pose } from "./places";
import roads from "./roads.json";
import { collegeRoads } from "./terrain";
import { northPond, shoreRoute } from "./lakeside";

export function radar() {
  const canvas = byId<HTMLCanvasElement>("radar"),
    ctx = canvas.getContext("2d")!;
  const chart = document.createElement("canvas");
  chart.width = 2140;
  chart.height = 1880;
  const m = chart.getContext("2d")!;
  m.fillStyle = "#88a77b";
  m.fillRect(0, 0, chart.width, chart.height);
  m.translate(1280, 1320);
  function path(points: readonly (readonly number[])[], width = 0, color = "#fff1cd") {
    m.beginPath();
    for (const [x, z] of points) m.lineTo(x, z);
    if (width) {
      m.strokeStyle = color;
      m.lineWidth = width;
      m.lineJoin = m.lineCap = "round";
      m.stroke();
    } else {
      m.fillStyle = color;
      m.fill();
    }
  }
  path(
    [
      [-274, -145],
      [-117, -150],
      [-58, -139],
      [40, -125],
      [125, -115],
      [160, -208],
      [235, -165],
      [245, -78],
      [198, -50],
      [129, -33],
      [33, -39],
      [-64, -19],
      [-277, -56],
    ],
    0,
    "#54abc4",
  );
  path(northPond, 0, "#54abc4");
  path(
    [
      [-50, 363],
      [-50, 310],
      [-67, 150],
    ],
    38,
    "#dfd8b9",
  );
  path(
    [
      [-190, 310],
      [180, 310],
    ],
    13,
    "#b2afa4",
  );
  path(
    [
      [-346, -46],
      [-336, -198],
      [-117, -198],
      [63, -198],
      [50, -95],
      [50, -5],
      [-25, -5],
      [-25, 157],
    ],
    10,
  );
  path(
    [
      [-25, -5],
      [214, 1],
      [432, 3],
      [399, -80],
      [399, -158],
      [725, -158],
    ],
    14,
  );
  path(
    [
      [396, -158],
      [550, -158],
      [550, -295],
      [576, -295],
    ],
    12,
  );
  for (const r of roads) path(r.points, r.width);
  for (const r of collegeRoads) path(r, 10);
  path(shoreRoute, 4);
  for (const p of options) {
    m.save();
    m.translate(p.x, p.z);
    m.rotate(-(p.angle ?? 0));
    m.fillStyle = p.kind === "park" ? "#6b976c" : "#cb9873";
    m.strokeStyle = "#f0d9b5";
    m.lineWidth = 2;
    if (p.name === "德旺图书馆") {
      m.fillRect(-49, 32, 106, 26);
      m.fillRect(-49, -50, 106, 20);
      for (const i of [-1, 1]) m.fillRect(i * 41 - 7, -36, 16, 77);
    } else {
      m.fillRect(-p.w / 2, -p.d / 2, p.w, p.d);
      m.strokeRect(-p.w / 2, -p.d / 2, p.w, p.d);
    }
    m.restore();
  }
  const arrow = byId("bearing").querySelector("i")!;
  let previous = "",
    direction = "";
  return (p: Pose, line: Point[], goal: Point, name: string, assisted: boolean) => {
    const zoom = p.mode === "fly" ? 0.415 : p.mode === "car" ? 0.92 : 1.53;
    const id = [
      Math.round(p.x * zoom),
      Math.round(p.z * zoom),
      Math.round(p.yaw * 100),
      zoom,
      goal.x,
      goal.z,
      line.length,
    ].join(",");
    if (id !== previous) {
      previous = id;
      ctx.fillStyle = "#93aa7c";
      ctx.fillRect(0, 0, 272, 272);
      ctx.save();
      ctx.translate(136, 136);
      ctx.scale(zoom, zoom);
      ctx.translate(-p.x, -p.z);
      ctx.drawImage(chart, -1280, -1320);
      if (line.length) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        for (const pt of line) ctx.lineTo(pt.x, pt.z);
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.lineWidth = 10 / zoom;
        ctx.strokeStyle = "#70431e";
        ctx.stroke();
        ctx.lineWidth = 6 / zoom;
        ctx.strokeStyle = "#ffdb64";
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(goal.x, goal.z, 8 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = "#ffc143";
      ctx.fill();
      ctx.lineWidth = 3 / zoom;
      ctx.strokeStyle = "#663c23";
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(136, 136);
      ctx.rotate(p.yaw);
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(17, 19);
      ctx.lineTo(0, 10);
      ctx.lineTo(-17, 19);
      ctx.closePath();
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#19435a";
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    const pointing = "rotate(" + (bearing(p, line[0] ?? goal) - p.yaw).toFixed(3) + "rad)";
    if (direction !== pointing) {
      arrow.style.transform = direction = pointing;
    }
    let length = distance(p, line[0] ?? goal);
    for (let i = 1; i < line.length; i++) length += distance(line[i - 1], line[i]);
    write(
      byId("bearing").querySelector("span")!,
      (assisted ? "跟随 · " : "") + name.split("（")[0] + "　" + formatDistance(length),
    );
  };
}
