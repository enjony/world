import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { elevation } from "./elevation";
import { overviewScale } from "./camera-depth";
import { TourClock } from "./tour-clock";
import { createTourView } from "./tour-view";
import { districts } from "./extension";
import {
  options,
  landmarks,
  places,
  searchPlaces,
  inside,
  nearest,
  spawn,
  getSaved,
  formatDistance,
  distance,
  type Point,
  type Place,
} from "./places";
import {
  add,
  byId as el,
  button,
  closeSheet,
  download,
  icon,
  keyTarget,
  openSheet,
  share,
  write,
} from "./ui";
import type { World, MapMode } from "./campus";

const view = (x: number, z: number, h = 0) => new T.Vector3(x, h + elevation(x, z), z);
const v = (x: number, z: number, h = 0) => view((x - 500) / 2, (z - 800) / 2, h);
const views: [string, T.Vector3, T.Vector3][] = [
  ["全景", new T.Vector3(-210, 0, -365), new T.Vector3(0, 2460, 1390)],
  ["南门", v(400, 1410, 8), new T.Vector3(16, 52, 118)],
  ["德旺图书馆", v(366, 978, 21), new T.Vector3(-80, 110, 155)],
  ["湖岸", v(580, 565), new T.Vector3(115, 135, 92)],
  ["航空航天学院", v(270, 305, 10), new T.Vector3(8, 78, 142)],
  ["学生广场", v(802, 450), new T.Vector3(35, 90, 115)],
  ["金泉楼", v(1146, 647, 12), new T.Vector3(72, 125, 150)],
  ["和木楼", v(1500, 680, 12), new T.Vector3(-70, 135, 180)],
  ["希平楼", v(1525, 959, 12), new T.Vector3(70, 124, 152)],
  ["运动场", v(1824, 220), new T.Vector3(-35, 254, 167)],
  ["南存钿楼", v(1750, 1199, 15), new T.Vector3(-35, 115, 187)],
  ["东门", v(1930, 484, 8), new T.Vector3(110, 62, 25)],
  ["南门台阶", v(366, 1165, 2), new T.Vector3(12, 18, 58)],
];
for (const [name, x, z] of districts)
  views.push([
    name,
    view(x, z, 10),
    name === "西南山地" ? new T.Vector3(268, 83, 136) : new T.Vector3(60, 235, 230),
  ]);
const shortName = (name: string) => name.split("（")[0];

export function atlas(world: World) {
  const { camera, canvas, frames, model } = world;
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = 1.47;
  controls.minPolarAngle = 0.0001;
  controls.minDistance = 14;
  controls.maxDistance = 7900;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = false;
  const target = controls.target;
  const status = el("status"),
    tour = el("tour"),
    exitTour = el("exitTour"),
    picker = el<HTMLSelectElement>("site"),
    nav = document.querySelector("nav")!;
  const hint = () =>
    matchMedia("(pointer:coarse)").matches ? "单指拖动 · 双指缩放" : "拖动旋转　右键平移　滚轮缩放";
  const updateTour = createTourView(v),
    clock = new TourClock();
  const terrain = model.getObjectByName("CampusTerrain") as T.Mesh;
  let land = terrain.material;
  let active = false,
    mode: MapMode = "whitebox",
    selected: Place | undefined,
    angle = 0;
  let forest = true,
    labels = true,
    relief = false,
    automatic = true,
    interacting = false;
  let location = getSaved() ?? spawn;
  const center = new T.Vector3(),
    eye = new T.Vector3();
  let saved = false,
    wasAuto = false,
    wasChosen: Place | undefined,
    touring: "idle" | "running" | "paused" = "idle";
  const originalLabel = tour.innerHTML;
  const press = (id: string, on: boolean) => el(id).setAttribute("aria-pressed", String(on));
  const orbit = () => camera.position.clone().sub(target);
  const update = () => {
    controls.update();
    frames.request();
  };
  const fit = () => {
    target.copy(views[0][1]);
    camera.position
      .copy(views[0][2])
      .multiplyScalar(overviewScale(camera.aspect) * (innerHeight < 510 ? 1.2 : 1))
      .add(target);
    update();
  };
  const mark = (i: number) =>
    Array.from(nav.children).forEach((n, j) => n.setAttribute("aria-pressed", String(i === j)));
  function unselect() {
    selected = undefined;
    picker.value = "";
    el("card").hidden = true;
    mark(-1);
    write(status, hint());
    frames.request();
  }
  function stopTour(restore = true) {
    if (touring === "idle") return;
    frames.cancel();
    touring = "idle";
    clock.reset();
    controls.enabled = active;
    exitTour.hidden = true;
    tour.innerHTML = originalLabel;
    if (restore) {
      automatic = wasAuto;
      camera.position.copy(eye);
      target.copy(center);
      if (automatic) fit();
      else update();
      if (wasChosen) select(wasChosen, false);
      else unselect();
    }
    el("markers").hidden = false;
    frames.request();
  }
  function focus(i: number) {
    stopTour(false);
    unselect();
    automatic = i === 0;
    if (automatic) fit();
    else {
      const [name, point, offset] = views[i];
      target.copy(point);
      camera.position
        .copy(offset)
        .multiplyScalar(Math.max(1, 0.8 / camera.aspect))
        .add(target);
      update();
      const found = places.find((p) => p.name.startsWith(name) || p.name === "一期" + name);
      if (found) select(found, false);
    }
    mark(i);
    frames.request();
  }
  views.forEach(([name], i) => button(nav, name, () => focus(i)));
  function select(p: Place, position = true) {
    stopTour(false);
    if (position) automatic = false;
    selected = p;
    mark(-1);
    const i = options.indexOf(p);
    picker.value = i < 0 ? "" : String(i);
    const h = elevation(p.x, p.z);
    if (position) {
      target.set(p.x, h + (p.category === "校门与风景" ? 2 : 12), p.z);
      const radius = Math.max(58, p.w, p.d) * Math.max(1, 0.71 / camera.aspect);
      const phi = (angle * Math.PI) / 2 + 0.22 + (p.angle ?? 0);
      camera.position
        .set(Math.sin(phi) * radius * 1.24, radius * 0.76, Math.cos(phi) * radius * 1.24)
        .add(target);
      update();
    }
    write(el("cardKind"), p.category + "　·　机位 " + (angle + 1) + " / 4");
    write(el("cardName"), p.name);
    write(
      el("cardText"),
      "距当前位置 " +
        formatDistance(distance(location, p.landing ?? p)) +
        "　·　地面海拔约 " +
        Math.round(h) +
        " 米",
    );
    write(status, p.name + " · 地面海拔约 " + Math.round(h) + " 米");
    el("card").hidden = false;
    el("layerPanel").hidden = true;
    frames.request();
  }
  const choose = (p: Place) => {
    angle = 0;
    select(p);
  };
  options.forEach((p, i) => picker.add(new Option(p.name, String(i))));
  picker.onchange = () => {
    if (!picker.value) focus(0);
    else choose(options[Number(picker.value)]);
    picker.blur();
  };
  el("dismiss").onclick = unselect;
  el("angle").onclick = () => {
    if (selected) {
      angle = (angle + 1) % 4;
      select(selected);
    }
  };
  el("visit").onclick = () => world.play("fly", selected);
  el("land").onclick = () => world.play("walk", selected);
  el("guide").onclick = () => world.play("guide", selected);
  el("start").onclick = () => world.play("start");
  el("resume").onclick = el("back").onclick = () => world.play("resume");
  const toggleMode = (next: MapMode) => {
    if (mode !== next) {
      stopTour();
      world.openMap(next, selected);
    }
  };
  el("whitebox").onclick = () => toggleMode("whitebox");
  el("sandbox").onclick = () => toggleMode("sandbox");
  function search() {
    pause();
    const body = openSheet("查找校园地点");
    const input = add(body, "input");
    input.placeholder = "输入地名、楼号或英文别名";
    input.type = "search";
    input.setAttribute("aria-label", "搜索地点");
    const row = add(body, "div", "", "categories"),
      list = add(body, "div", "", "list");
    const kinds = ["", "教学科研", "宿舍", "生活", "运动与休闲", "校门与风景"];
    let category = "";
    for (const kind of kinds)
      button(row, kind || "全部", () => {
        category = kind;
        refresh();
      });
    function refresh() {
      list.replaceChildren();
      list.scrollTop = 0;
      Array.from(row.children).forEach((b, i) =>
        b.setAttribute("aria-pressed", String(category === kinds[i])),
      );
      const matches = searchPlaces(input.value, category);
      for (const p of matches) {
        const b = button(list, p.name, () => {
          closeSheet();
          choose(p);
        });
        add(b, "small", formatDistance(distance(location, p.landing ?? p)));
      }
      if (!matches.length) add(list, "p", "没有匹配地点，试试“图书馆”或“南门”。");
    }
    refresh();
    input.oninput = refresh;
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat) list.querySelector("button")?.click();
      }
    };
    input.focus();
  }
  el("search").onclick = search;
  function layers() {
    press("labels", labels);
    press("trees", forest && mode === "sandbox");
    press("contours", relief);
    el("trees").disabled = mode === "whitebox";
    el("reliefKey").hidden = !relief;
    world.layer(forest, relief);
  }
  el("layers").onclick = () => {
    el("layerPanel").hidden = !el("layerPanel").hidden;
  };
  el("labels").onclick = () => {
    labels = !labels;
    layers();
  };
  el("trees").onclick = () => {
    forest = !forest;
    layers();
  };
  el("contours").onclick = () => {
    relief = !relief;
    layers();
  };
  function drag(pan: boolean) {
    controls.mouseButtons.LEFT = pan ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = pan ? T.MOUSE.ROTATE : T.MOUSE.PAN;
    controls.touches.ONE = pan ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    press("pan", pan);
    press("rotate", !pan);
  }
  el("pan").onclick = () => drag(true);
  el("rotate").onclick = () => drag(false);
  const zoom = (factor: number) => {
    stopTour();
    automatic = false;
    camera.position.copy(orbit().multiplyScalar(factor)).add(target);
    update();
  };
  el("plus").onclick = () => zoom(0.72);
  el("minus").onclick = () => zoom(1 / 0.72);
  function rotate(over: boolean) {
    stopTour();
    automatic = false;
    const phi = over ? (controls.getPolarAngle() < 0.05 ? 0.77 : 0.001) : controls.getPolarAngle();
    const theta = over ? controls.getAzimuthalAngle() : 0;
    camera.position.setFromSphericalCoords(orbit().length(), phi, theta).add(target);
    update();
  }
  el("north").onclick = () => rotate(false);
  el("top").onclick = () => rotate(true);
  el("fit").onclick = () => focus(0);
  function locate() {
    stopTour(false);
    automatic = false;
    unselect();
    target.copy(view(location.x, location.z));
    camera.position.set(0, 176, 118).add(target);
    update();
    write(status, "我的位置 · " + nearest(location).place.name + "附近");
  }
  el("locate").onclick = locate;
  function link() {
    const url = new URL(
      mode === "sandbox" ? "/sky_view?mode=sandsandbox" : "/sky_view",
      window.location.origin,
    );
    if (selected && places.includes(selected)) url.searchParams.set("place", selected.key);
    if (selected?.key === "custom")
      url.searchParams.set("point", [selected.x, selected.z].join(","));
    url.searchParams.set("angle", String(angle + 1));
    url.searchParams.set(
      "camera",
      [...camera.position.toArray(), ...target.toArray()].map((n) => n.toFixed(3)).join(","),
    );
    url.searchParams.set("layers", [labels, forest, relief].map(Number).join(""));
    share(url.href);
  }
  el("share").onclick = link;
  el("aerial").onclick = () => download(world.photo(), "翔安-" + (selected?.name ?? "校园全景"));
  el("mapHelp").onclick = () => {
    pause();
    const body = openSheet("地图指南");
    add(
      body,
      "p",
      "点建筑、地名或空地选择落点。查地点支持中文、楼号和常用英文别名。换机位可以从四个方向查看同一栋楼。",
    );
    add(body, "h3", "移动镜头");
    add(
      body,
      "p",
      "单指拖动，双指平移或缩放。可选旋转或平移。键盘方向键平移，＋ / − 缩放，N 朝北，V 切换俯视，Home 全览，C 回到我的位置。",
    );
    add(body, "h3", "继续旅行");
    add(
      body,
      "p",
      "M 返回漫游，P 保存鸟瞰图，/ 查地点。查看地图不影响漫游进度。建筑与高程依据 2024 校图和 Copernicus GLO-30 估算，仅供游玩。",
    );
    button(body, "开始南门计时", () => world.play("race"), "solid");
  };
  const markerRoot = el("markers"),
    me = button(markerRoot, "", locate);
  me.id = "me";
  me.setAttribute("aria-label", "回到我的位置");
  icon(add(me, "i"), "arrow");
  const pool = Array.from({ length: 18 }, () => {
    const b = button(markerRoot, "", () => {});
    b.hidden = true;
    return b;
  });
  // Project the actual remaining turns from the walking planner. No path is
  // inferred from a straight bearing, and standalone maps load no pathfinder.
  const line = el<SVGPathElement>("courseLine");
  let routePoints: T.Vector3[] = [];
  function trail() {
    if (!routePoints.length) return;
    const screen = new T.Vector3();
    let d = "",
      connected = false;
    for (const pt of routePoints) {
      screen.copy(pt).project(camera);
      if (screen.z < -1 || screen.z > 1) {
        connected = false;
        continue;
      }
      d +=
        (connected ? "L" : "M") +
        Math.round(((screen.x + 1) * innerWidth) / 2) +
        " " +
        Math.round(((1 - screen.y) * innerHeight) / 2);
      connected = true;
    }
    line.setAttribute("d", d);
  }
  const point = new T.Vector3();
  const boxes: number[][] = [];
  function project(p: Point, height: number, w: number, h: number, important = false) {
    point.set(p.x, elevation(p.x, p.z) + height, p.z).project(camera);
    const x = Math.round((point.x + 1) * 0.5 * innerWidth),
      y = Math.round((1 - point.y) * 0.5 * innerHeight);
    if (
      point.z > 1 ||
      point.z < -1 ||
      x < w / 2 + 5 ||
      x > innerWidth - w / 2 - 5 ||
      y < 58 ||
      y > innerHeight - 56
    )
      return;
    const r = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    if (
      !important &&
      boxes.some((b) => r[0] < b[2] + 8 && r[2] > b[0] - 8 && r[1] < b[3] + 6 && r[3] > b[1] - 6)
    )
      return;
    boxes.push(r);
    return "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
  }
  function afterFrame() {
    if (!active || touring !== "idle") return;
    trail();
    const azimuth = controls.getAzimuthalAngle();
    el("north").style.transform = "rotate(" + azimuth + "rad)";
    write(el("top"), controls.getPolarAngle() < 0.05 ? "3D" : "2D");
    const dist = orbit().length(),
      meters = (2 * dist * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;
    const scale =
      [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
        .filter((s) => s / meters < (innerWidth < 620 ? 60 : 96))
        .at(-1) ?? 1;
    el("scale").style.width = scale / meters + "px";
    write(el("scale"), formatDistance(scale));
    boxes.length = 0;
    for (const node of [
      el("finder"),
      el("card"),
      el("mapTools"),
      nav,
      document.querySelector("header")!,
      document.querySelector("footer")!,
    ]) {
      if (node.hidden) continue;
      const r = node.getBoundingClientRect();
      boxes.push([r.left, r.top, r.right, r.bottom]);
    }
    const spot = project(location, 3, 36, 36);
    me.hidden = !spot;
    if (spot) {
      me.style.transform = spot;
      me.firstElementChild!.setAttribute(
        "style",
        "transform:rotate(" + (location.yaw + azimuth) + "rad)",
      );
    }
    let used = 0;
    const order =
      innerWidth < 620 && dist > 1050
        ? [landmarks[2], landmarks[8], landmarks[13], landmarks[12], landmarks[10], ...landmarks]
        : places;
    if (labels)
      for (const p of selected ? [selected, ...order] : order) {
        if (p !== selected && dist > 1050 && !landmarks.includes(p)) continue;
        const name = shortName(p.name),
          transform = project(
            p,
            p.category === "校门与风景" ? 4 : 24,
            name.length * (innerWidth < 620 ? 11 : 13) + (innerWidth < 620 ? 22 : 28),
            innerWidth < 620 ? 22 : 28,
          );
        if (!transform) continue;
        const b = pool[used++];
        b.hidden = false;
        write(b, name);
        b.style.transform = transform;
        b.classList.toggle("active", p === selected);
        b.onclick = () => choose(p);
        if (used >= (innerWidth < 620 ? 8 : pool.length)) break;
      }
    for (let i = used; i < pool.length; i++) pool[i].hidden = true;
  }
  function custom(x: number, z: number) {
    return {
      x,
      z,
      w: 6,
      d: 6,
      key: "custom",
      category: "自选落点",
      name: shortName(nearest({ x, z }).place.name) + "附近",
    };
  }
  const ray = new T.Raycaster();
  let tap: PointerEvent | undefined,
    touches = new Set<number>();
  canvas.addEventListener("pointerdown", (event) => {
    if (!active) return;
    touches.add(event.pointerId);
    tap = touches.size === 1 && event.button === 0 && event.isPrimary ? event : undefined;
  });
  canvas.addEventListener("pointercancel", (e) => {
    touches.delete(e.pointerId);
    tap = undefined;
  });
  canvas.addEventListener("pointerup", (e) => {
    touches.delete(e.pointerId);
    const start = tap;
    tap = undefined;
    if (
      !active ||
      touring !== "idle" ||
      !start ||
      e.pointerId !== start.pointerId ||
      Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5
    )
      return;
    ray.setFromCamera(
      new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      camera,
    );
    const hit = ray
      .intersectObject(model, true)
      .find((h) => h.object.visible && !h.object.userData.visualProxy);
    if (!hit) return;
    const { x, z } = hit.point;
    if (!inside(x, z)) return;
    const matching = places
      .filter((p) => {
        const dx = x - p.x,
          dz = z - p.z,
          a = p.angle ?? 0;
        return (
          Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= p.w / 2 + 2 &&
          Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) <= p.d / 2 + 2
        );
      })
      .sort((a, b) => distance(a, { x, z }) - distance(b, { x, z }));
    if (matching.length) choose(matching[0]);
    else {
      angle = 0;
      select(custom(x, z), false);
    }
  });
  controls.addEventListener("start", () => {
    interacting = true;
  });
  controls.addEventListener("end", () => {
    interacting = false;
  });
  controls.addEventListener("change", () => {
    if (active) {
      if (interacting) automatic = false;
      frames.request();
    }
  });
  function tick(now: number) {
    if (touring !== "running" || !active) return;
    const t = clock.advance(now);
    updateTour(t, camera.position, target);
    camera.lookAt(target);
    write(status, "路线预览 " + Math.round(t * 100) + "% · 再次点击暂停");
    frames.draw();
    if (t < 1) frames.animate(tick, 30);
    else stopTour();
  }
  function pause() {
    if (touring !== "running") return;
    frames.cancel();
    touring = "paused";
    write(tour, "继续漫游");
    write(status, "已暂停 · " + Math.round(clock.progress * 100) + "%");
  }
  tour.onclick = () => {
    if (touring === "running") return pause();
    if (touring === "idle") {
      eye.copy(camera.position);
      center.copy(target);
      wasAuto = automatic;
      wasChosen = selected;
      automatic = false;
      unselect();
      exitTour.hidden = false;
      el("markers").hidden = true;
      line.removeAttribute("d");
    }
    touring = "running";
    controls.enabled = false;
    write(tour, "暂停漫游");
    const now = performance.now();
    clock.resume(now);
    tick(now);
  };
  exitTour.onclick = () => stopTour();
  window.addEventListener("pagehide", pause);
  window.addEventListener("xa-pause", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("keydown", (e) => {
    // A cached scene can finish switching between window listeners on one
    // keydown. Never claim M or Escape again in the newly active scene.
    if (e.defaultPrevented || !active || keyTarget(e)) return;
    const arrows: Record<string, number[]> = {
      ArrowUp: [0, -1],
      KeyW: [0, -1],
      ArrowDown: [0, 1],
      KeyS: [0, 1],
      ArrowRight: [1, 0],
      KeyD: [1, 0],
      ArrowLeft: [-1, 0],
      KeyA: [-1, 0],
    };
    const delta = arrows[e.code];
    if (delta) {
      e.preventDefault();
      stopTour();
      automatic = false;
      const step = new T.Vector3(delta[0], 0, delta[1])
        .applyAxisAngle(new T.Vector3(0, 1, 0), controls.getAzimuthalAngle())
        .multiplyScalar(orbit().length() * 0.038);
      target.add(step);
      camera.position.add(step);
      update();
      return;
    }
    if (e.repeat) return;
    if (e.code === "Escape") {
      e.preventDefault();
      if (touring !== "idle") stopTour();
      else if (!el("layerPanel").hidden) el("layerPanel").hidden = true;
      else if (selected) unselect();
      else world.play("resume");
    }
    const id = (
      {
        Slash: "search",
        KeyC: "locate",
        KeyV: "top",
        KeyH: "mapHelp",
        KeyN: "north",
        Home: "fit",
        KeyP: "aerial",
        KeyM: "back",
        Equal: "plus",
        Minus: "minus",
      } as Record<string, string>
    )[e.code];
    if (id) {
      e.preventDefault();
      el(id).click();
    }
  });
  return {
    enter(next: MapMode, place?: Place) {
      active = true;
      mode = next;
      el("atlas").hidden = false;
      controls.enabled = true;
      camera.fov = 44;
      camera.updateProjectionMatrix();
      press("whitebox", mode === "whitebox");
      press("sandbox", mode === "sandbox");
      const trip = world.route(),
        pose = getSaved();
      location = pose ?? spawn;
      routePoints =
        trip && trip.via.length ? [trip.start, ...trip.via].map((pt) => view(pt.x, pt.z, 1)) : [];
      line.removeAttribute("d");
      el("resume").hidden = !pose && !trip;
      write(el("resume"), trip ? "继续指路" : "继续上次");
      land = terrain.material;
      const params = new URLSearchParams(window.location.search);
      if (saved) {
        automatic = wasAuto;
        camera.position.copy(eye);
        target.copy(center);
        update();
        if (place && place !== wasChosen) choose(place);
        else if (wasChosen) select(wasChosen, false);
        else if (automatic) fit();
      } else {
        focus(0);
        if (place) choose(place);
      }
      const state = params.get("layers");
      if (state && /^[01]{3}$/.test(state)) {
        [labels, forest, relief] = [...state].map((c) => c === "1");
      }
      layers();
      const xy = params.get("point")?.split(",").map(Number);
      if (xy?.length === 2 && inside(xy[0], xy[1])) choose(custom(xy[0], xy[1]));
      const n = Number(params.get("angle"));
      if (selected && Number.isInteger(n) && n > 0 && n < 5) {
        angle = n - 1;
        select(selected);
      }
      const values = params.get("camera")?.split(",").map(Number);
      if (
        values?.length === 6 &&
        values.every((n) => Number.isFinite(n) && Math.abs(n) < 10000) &&
        values[1] > values[4] &&
        Math.abs(values[3]) < 2500 &&
        Math.abs(values[5]) < 2500
      ) {
        automatic = false;
        camera.position.fromArray(values);
        target.fromArray(values, 3);
        update();
      }
      el("layerPanel").hidden = true;
    },
    stop() {
      if (!active) return;
      stopTour();
      center.copy(target);
      eye.copy(camera.position);
      wasAuto = automatic;
      wasChosen = selected;
      saved = true;
      active = false;
      controls.enabled = false;
      touches.clear();
      tap = undefined;
      interacting = false;
      el("atlas").hidden = true;
    },
    resize() {
      if (active && automatic) fit();
    },
    restoreLand() {
      terrain.material = land;
    },
    close() {
      return controls.getDistance() < 420;
    },
    afterFrame,
  };
}
