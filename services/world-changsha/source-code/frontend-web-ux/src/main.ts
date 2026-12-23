import "@libraries/city-runtime/cockpit.css";
import { begin } from "./views";
import { findPlace, localName, nearest, poseOf, type Place } from "./geography";
import { resume } from "./persistence";
const session = resume(location.search);
const ui = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const atlas = ui<HTMLDialogElement>("atlas"),
  guide = ui<HTMLDialogElement>("guide");
const paused = ui<HTMLDialogElement>("paused");
const mapRoute = location.pathname.startsWith("/map");
let timer = 0;
function notice(message: string) {
  const target = ui("notice");
  target.textContent = message;
  target.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (target.hidden = true), 3200);
}
const p = session.pose;
let last: string | undefined;
function locationLabel() {
  scheduleSave();
  const place = localName(p);
  if (place.name === last) return;
  last = place.name;
  ui("district").textContent = place.district;
  ui("location").textContent = place.name;
  document.title = place.name + " · 星城漫游";
}
function label() {
  last = undefined;
  locationLabel();
}
type Game = Awaited<ReturnType<typeof import("./scene").play>>;
let game: Game | undefined,
  loading = false;
const active = () => !atlas.open && !guide.open && !paused.open && !loading && !!game;
async function start() {
  if (game || loading) return;
  loading = true;
  ui("waiting").hidden = false;
  try {
    // Start the selected district, engine and GPU together. /map only
    // enters this code after the reader chooses a destination.
    const canvas = ui<HTMLCanvasElement>("city");
    const scene = Promise.all([import("./scene"), begin(p)]);
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw Error("需要 WebGL 2");
    const [{ play }] = await scene;
    game = await play(canvas, gl, p, { active, notice, menu: showMap, aerial: fly, locationLabel });
    session.checkLanding();
    label();
    ui("waiting").hidden = true;
    if (session.warning) notice("此浏览器暂时无法保存进度");
    if (new URL(location.href).searchParams.get("view") === "aerial") fly();
  } catch (error) {
    failure(error);
  } finally {
    loading = false;
    game?.start();
  }
}
function failure(error: unknown) {
  console.error(error);
  const target = ui("waiting");
  target.hidden = false;
  target.textContent = "街景载入失败";
  const retry = document.createElement("button");
  retry.textContent = "重新载入";
  retry.onclick = () => location.reload();
  target.append(retry);
}
function fly() {
  if (!game) return;
  game.toggle();
  const flag = game.aerial();
  document.documentElement.dataset.aerial = String(flag);
  const btn = ui("aerial");
  btn.setAttribute("aria-pressed", String(flag));
  const text = flag ? "回到地面" : "俯瞰";
  btn.setAttribute("aria-label", text);
  btn.title = text + " (V)";
}
async function travel(place: Place, signal: AbortSignal) {
  if (loading) return;
  if (game) {
    // The open atlas pauses controls. Closing it must resume input even if
    // a shared district download is still in flight.
    await game.visit(place, signal);
    if (signal.aborted) return;
    if (game.aerial()) fly();
  } else {
    delete p.under;
    Object.assign(p, poseOf(place));
  }
  const url = new URL(location.href);
  url.pathname = "/";
  url.searchParams.set("place", place.id);
  url.searchParams.delete("view");
  history.replaceState(null, "", url);
  atlas.close();
  label();
  if (!game) await start();
}
async function showMap() {
  if (atlas.open || guide.open || paused.open || loading) return;
  game?.reset();
  try {
    const { drawMap } = await import("./map");
    if (atlas.open || guide.open || paused.open || loading) return;
    drawMap(atlas, p, travel);
    atlas.showModal();
    ui("waiting").hidden = true;
  } catch (error) {
    if (!game) failure(error);
    else notice("游览图载入失败");
  }
}
atlas.onclose = () => {
  if (!game && !loading) {
    const url = new URL(location.href);
    url.pathname = "/";
    history.replaceState(null, "", url);
    void start();
  }
};
ui("help").onclick = () => {
  game?.reset();
  // The Taiping Street landing is closer than the middle of the bridge
  // from the east underpass. Keep the river crossing in view there.
  const landmark =
    findPlace(localName(p).name) ?? (p.under ? findPlace("bridge")! : nearest([p.x, p.z]));
  const preview = new URL("/sky-view", location.origin);
  preview.searchParams.set("place", landmark.id);
  if (new URLSearchParams(location.search).get("prefetch") === "0")
    preview.searchParams.set("prefetch", "0");
  ui<HTMLAnchorElement>("white").href = preview.pathname + preview.search;
  preview.searchParams.set("mode", "sandbox");
  ui<HTMLAnchorElement>("colored").href = preview.pathname + preview.search;
  guide.showModal();
};
ui("aerial").onclick = fly;
ui("map").onclick = showMap;
ui("nearby").onclick = showMap;
ui("pause").onclick = () => {
  if (!active()) return;
  game?.reset();
  ui("pause-place").textContent = localName(p).name;
  paused.showModal();
};
ui("open-atlas").onclick = () => {
  paused.close();
  void showMap();
};
if (new URLSearchParams(location.search).get("prefetch") === "0") {
  for (const id of ["sky", "overview"]) ui<HTMLAnchorElement>(id).href = "/sky-view?prefetch=0";
}
let autosave = 0;
function scheduleSave() {
  if (autosave || !game?.canSave() || !session.changed()) return;
  autosave = window.setTimeout(() => {
    autosave = 0;
    if (active() && !document.hidden) save();
  }, 6000);
}
function save() {
  clearTimeout(autosave);
  autosave = 0;
  if (game?.canSave() && !loading && !session.write()) notice("进度未保存，已有记录已保留");
}
addEventListener("pagehide", save);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) save();
});
if (mapRoute) void showMap();
else void start();
