import { byId, openSheet, add, button, closeSheet, download, storage, persist } from "./ui";
import type { Place } from "./places";
type Card = { image: string; place: string; name: string; date: string };
const key = "album-v1";
export function album() {
  return storage<Card[]>(
    key,
    [],
    (v) =>
      Array.isArray(v) &&
      v.every(
        (c) =>
          typeof c?.image === "string" &&
          c.image.startsWith("data:image/jpeg;base64,") &&
          typeof c.name === "string" &&
          typeof c.date === "string",
      ),
  );
}
function show(card: Card, caption: string) {
  const body = openSheet(card.name + " · 翔安");
  const photo = add(body, "img");
  photo.alt = card.name;
  photo.src = card.image;
  add(body, "p", card.date + "　" + caption);
  const row = add(body, "div", "", "row");
  button(row, "保存图片", () => download(card.image, "翔安-" + card.name), "solid");
  button(row, "我的相册", gallery);
  button(row, "返回漫游", closeSheet);
}
export function gallery() {
  const body = openSheet("校园明信片");
  const shots = album();
  add(
    body,
    "p",
    shots.length
      ? "在浏览器中保存最近 9 张。点照片可以查看或下载。"
      : "在地标旁按 P 或点相机图标，留下第一张校园明信片。",
  );
  const grid = add(body, "div", "", "album");
  for (const card of shots) {
    const b = button(grid, "", () => show(card, "本地相册"));
    const img = add(b, "img");
    img.alt = card.name;
    img.src = card.image;
    add(b, "span", card.name);
  }
  button(add(body, "div", "", "row"), "返回漫游", closeSheet, "solid");
}
export function snap(source: HTMLCanvasElement, place: Place, stamp: boolean) {
  const mini = document.createElement("canvas");
  const scale = Math.min(1, 1120 / Math.max(source.width, source.height));
  mini.width = Math.round(source.width * scale);
  mini.height = Math.round(source.height * scale);
  mini.getContext("2d")!.drawImage(source, 0, 0, mini.width, mini.height);
  const card = {
    image: mini.toDataURL("image/jpeg", 0.82),
    place: stamp ? place.key : "",
    name: place.name.split("（")[0],
    date: new Date().toLocaleDateString("zh-CN"),
  };
  const shots = [card, ...album()].slice(0, 9);
  const ok = persist(key, shots);
  show(
    card,
    ok
      ? stamp
        ? "已收藏地标明信片"
        : "已保存，靠近地标可点亮明信片"
      : "浏览器存储空间不足，请直接保存图片",
  );
  byId("content").querySelector("img")!.alt = card.name;
  return ok;
}
