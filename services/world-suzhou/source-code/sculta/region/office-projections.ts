/** Offline only. Project the actual walk geometry in the entrance frame. */
import * as T from "three";
import { drawLandmark, dispose } from "../../frontend-web-ux/src/region/blocks";
import { sites } from "../../frontend-web-ux/src/region/sites";
import { offices, type OfficeId } from "../../frontend-web-ux/src/commute/offices";

const canvas = document.createElement("canvas");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const width = 960,
  height = 762;
renderer.setSize(width, height, false);
renderer.setClearColor(0xeaf0f1);
renderer.shadowMap.enabled = true;
type Pass = "model" | "clay" | "sun" | "albedo" | "silhouette";
const views = [
  ["入口", 0, 0, 1],
  ["背面", 0, 0, -1],
  ["左侧", -1, 0, 0],
  ["右侧", 1, 0, 0],
  ["屋顶", 0, 1, 0],
  ["斜视", 0.71, 0.54, 1],
] as const;
async function project(id: OfficeId, pass: Pass, nudge = 0) {
  const o = offices[id];
  const site = (await sites(o.x, o.z, 0, 0, 150)).find((l) => l.id === o.id)!;
  const clay = pass === "clay" || pass === "sun";
  const material =
    pass === "albedo" || pass === "silhouette"
      ? new T.MeshBasicMaterial({
          color: pass === "silhouette" ? 0x062638 : 0xffffff,
          vertexColors: pass === "albedo",
        })
      : new T.MeshLambertMaterial({
          color: clay ? 0xf3efdf : 0xffffff,
          side: clay ? T.FrontSide : T.DoubleSide,
          vertexColors: !clay,
        });
  const model = drawLandmark(site, { material, plain: material, scale: "walk" }, true);
  if (pass !== "model") for (const child of model.children) child.visible = false;
  const group = new T.Group();
  group.add(model);
  model.position.set(-o.x, 0, -o.z);
  group.rotation.y = o.angle;
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xffedd3, 2.68);
  sun.position.set(-93, 62, 77);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -108,
    right: 108,
    bottom: -104,
    top: 104,
    near: 0.5,
    far: 320,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.052;
  scene.add(group, sun);
  if (pass !== "sun") scene.add(new T.HemisphereLight(0xeef6ff, 0xd9d7d4, 1.93));
  const sheet = document.createElement("canvas");
  sheet.width = width * 3;
  sheet.height = (height + 74) * 2 + 104;
  const paper = sheet.getContext("2d")!;
  paper.fillStyle = "#f9fbfb";
  paper.fillRect(0, 0, sheet.width, sheet.height);
  paper.fillStyle = "#153335";
  paper.font = "650 48px -apple-system, PingFang SC, sans-serif";
  paper.fillText(o.name + "    /    苏州通勤", 43, 71);
  paper.font = "500 29px -apple-system, PingFang SC, sans-serif";
  paper.fillStyle = "#465f62";
  paper.fillText("入口朝向为基准  ·  游戏模型正投影  ·  非实测图纸", 2060, 69);
  const pivot = new T.Vector3(0, o.id === "zhongmeng" ? 22 : 19, 0);
  const extent = o.id === "zhongmeng" ? 131 : 145;
  const samples = [];
  for (const [i, [title, x, y, z]] of views.entries()) {
    const frame = i === 4 ? extent * 1.41 : i === 5 ? extent * 1.32 : extent;
    const w = frame / 2,
      h = (w * height) / width;
    const camera = new T.OrthographicCamera(-w, w, h, -h, 0.25, 500);
    if (i === 4) camera.up.set(0, 0, -1);
    const center = pivot.clone();
    if (i === 4) center.set(0, 0, 20);
    camera.position.set(x, y, z).normalize().multiplyScalar(220).add(center);
    camera.lookAt(center);
    camera.translateX((nudge * frame) / width);
    renderer.render(scene, camera);
    const u = (i % 3) * width,
      v = 104 + Math.floor(i / 3) * (height + 74);
    paper.drawImage(canvas, u + 5, v, width - 10, height);
    paper.fillStyle = "#183e42";
    paper.fillText("0" + (i + 1) + "   " + title, u + 28, v + height + 45);
    samples.push({
      title,
      eye: camera.position.toArray(),
      width: frame,
      calls: renderer.info.render.calls,
    });
  }
  const triangles = model.geometry.index!.count / 3;
  const bytes = Object.values(model.geometry.attributes).reduce(
    (n, buffer) => n + buffer.array.byteLength,
    model.geometry.index!.array.byteLength,
  );
  dispose(group);
  material.dispose();
  sun.dispose();
  if (renderer.getContext().isContextLost()) throw Error("Lost WebGL context");
  return { id, pass, triangles, bytes, samples, png: sheet.toDataURL().split(",")[1]! };
}
declare global {
  interface Window {
    officeProjection: typeof project;
  }
}
window.officeProjection = project;
