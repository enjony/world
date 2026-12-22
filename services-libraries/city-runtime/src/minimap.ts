export type Point = [number, number];
export type Streets = {
  water: Point[][];
  islands?: Point[][];
  roads: Point[][];
  lanes?: Point[][];
  scale: number;
  extra?: (ctx: CanvasRenderingContext2D, x: number, z: number) => void;
};
type Stop = { id: string; x: number; z: number; name: string };
type Position = { x: number; z: number; yaw: number };
function paths(rings: Point[][]) {
  const path = new Path2D();
  for (const ring of rings) {
    if (!ring.length) continue;
    path.moveTo(...ring[0]!);
    for (let i = 1; i < ring.length; i++) path.lineTo(...ring[i]!);
  }
  return path;
}
export function minimap(places: Stop[], geo: Streets, key: string) {
  const ctx = document.querySelector<HTMLCanvasElement>("#radar")!.getContext("2d")!;
  const info = document.querySelector<HTMLElement>("#nearby span")!;
  const arrow = document.querySelector<SVGElement>("#nearby svg")!;
  const count = document.querySelector<HTMLElement>("#progress b")!;
  const roads = paths(geo.roads),
    lanes = paths(geo.lanes ?? []);
  const water = paths(geo.water),
    islands = paths(geo.islands ?? []);
  // A landmark may have several ground entrances with a single discovery id.
  const total = new Set(places.map((place) => place.id)).size;
  const visited = new Set<string>();
  // Separate per-stop flags let two tabs discover different places without
  // competing for ownership of the saved walking pose.
  function restore() {
    try {
      for (const place of places)
        if (localStorage.getItem(key + place.id) === "1") visited.add(place.id);
    } catch {
      /* Private tabs can still track this visit. */
    }
    count.textContent = visited.size + " / " + total;
  }
  restore();
  window.addEventListener("storage", restore);
  let x = Infinity,
    z = Infinity,
    angle = Infinity;
  return (p: Position, yaw: number, ground: boolean) => {
    if (
      Math.abs(p.x - x) < 0.17 &&
      Math.abs(p.z - z) < 0.17 &&
      Math.abs(yaw - angle) < 0.015 &&
      !ground
    )
      return;
    const distance = (a: Stop) => Math.hypot(p.x - a.x, p.z - a.z);
    let target = places[0]!;
    for (const place of places) {
      if (distance(place) < distance(target)) target = place;
      if (!ground || distance(place) > 13 || visited.has(place.id)) continue;
      visited.add(place.id);
      count.textContent = visited.size + " / " + total;
      try {
        localStorage.setItem(key + place.id, "1");
      } catch {
        /* Session progress remains usable. */
      }
    }
    if (Math.abs(p.x - x) < 0.17 && Math.abs(p.z - z) < 0.17 && Math.abs(yaw - angle) < 0.015)
      return;
    x = p.x;
    z = p.z;
    angle = yaw;
    if (distance(target) < 6) {
      // Guide to the closest other stop once we reach the marker.
      target =
        places
          .filter((stop) => stop.id !== target.id)
          .sort((a, b) => distance(a) - distance(b))[0] ?? target;
    }
    info.textContent = target.name + " · " + Math.round(distance(target)) + " m";
    arrow.style.transform = "rotate(" + (Math.atan2(target.x - x, z - target.z) - angle) + "rad)";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#506f5c";
    ctx.fillRect(0, 0, 240, 240);
    ctx.translate(120, 120);
    ctx.save();
    ctx.rotate(-angle);
    ctx.scale(geo.scale, geo.scale);
    ctx.translate(-x, -z);
    ctx.fillStyle = "#4b9ea6";
    ctx.fill(water);
    ctx.fillStyle = "#729b65";
    ctx.fill(islands);
    geo.extra?.(ctx, x, z);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#a9b39c";
    ctx.lineWidth = 10;
    ctx.stroke(roads);
    ctx.strokeStyle = "#e6deba";
    ctx.lineWidth = 7;
    ctx.stroke(roads);
    ctx.strokeStyle = "#e8dbb7";
    ctx.lineWidth = 3;
    ctx.stroke(lanes);
    for (const place of places) {
      if (distance(place) * geo.scale > 120) continue;
      ctx.beginPath();
      ctx.arc(place.x, place.z, 6 / geo.scale, 0, Math.PI * 2);
      ctx.fillStyle = visited.has(place.id) ? "#fbd16c" : "#fff";
      ctx.fill();
      ctx.lineWidth = 2 / geo.scale;
      ctx.strokeStyle = "#283a38";
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 13);
    ctx.lineTo(0, 8);
    ctx.lineTo(-13, 13);
    ctx.closePath();
    ctx.fillStyle = "#ffd676";
    ctx.fill();
    ctx.strokeStyle = "#173541";
    ctx.lineWidth = 3;
    ctx.stroke();
  };
}
