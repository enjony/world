/** Workstation only. Render the same compiled parts that are used nearby in
 * a live walk. This is a geometric review, independent of the generated art. */
import * as T from "three";
import { drawLandmark } from "../../frontend-web-ux/src/region/blocks";
import { sites } from "../../frontend-web-ux/src/region/sites";
import { gate } from "../../frontend-web-ux/src/region/gate-plan";

const bearings: Record<string, number> = {
  "suzhou-north": 0.555,
  "tiger-hill": 1.708,
  "museum-west": -Math.PI * 0.5,
  yan: 0.47,
  bay: Math.PI * 0.5,
  ifs: 1.57,
  scac: 0,
  skywalk: -0.1,
  ciyun: 0,
  tongli: 1.395,
  beisi: 0,
  panmen: 0,
  orient: gate.angle,
};
const models = sites(0, 0, 70000, 70000, 70000);
const canvas = document.createElement("canvas");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const width = 2688,
  height = 1152;
renderer.setSize(width, height, false);
renderer.setClearColor(0xffffff);
renderer.autoClear = false;
type Rect = [x: number, y: number, w: number, h: number];
async function project(id: string, wide: boolean, detail: boolean) {
  const site = (await models).find((s) => s.id === id);
  if (!site || !site.detailed || !Object.hasOwn(bearings, id)) throw Error("Unknown site " + id);
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const model = drawLandmark(
    site,
    {
      material,
      plain: material,
      scale: detail ? "walk" : "whitebox",
    },
    detail,
  );
  model.geometry.translate(-site.x, 0, -site.z);
  model.geometry.rotateY(bearings[id]!);
  model.geometry.computeBoundingBox();
  const bounds = model.geometry.boundingBox!;
  const center = bounds.getCenter(new T.Vector3()),
    size = bounds.getSize(new T.Vector3());
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xfff9ef, detail ? 2.12 : 1.82);
  sun.position.set(440, 840, 580);
  scene.add(model, sun, new T.HemisphereLight(0xfffefc, 0xbbcddd, detail ? 1.97 : 1.52));
  renderer.setScissorTest(false);
  renderer.clear();
  const part = Math.floor(2490 * Math.max(0.32, Math.min(0.79, size.x / (size.x + size.z))));
  const panels: [Rect, Rect, Rect] = wide
    ? [
        [52, 612, part, 480],
        [part + 110, 612, 2490 - part, 480],
        [52, 44, 2584, 494],
      ]
    : [
        [39, 44, 840, 1060],
        [923, 44, 842, 1060],
        [1812, 44, 838, 1060],
      ];
  const orient = id === "orient";
  const faceScale = orient
    ? 2.96
    : 0.95 * Math.min(panels[0][2] / size.x, panels[1][2] / size.z, panels[0][3] / size.y);
  const views = orient ? ["east", "west", "south"] : ["front", "side", "plan"];
  const scales: number[] = [];
  for (const [i, [x, y, w, h]] of panels.entries()) {
    const plan = views[i] === "plan",
      side = views[i] === "south";
    const scale = plan ? 0.94 * Math.min(w / size.x, h / size.z) : faceScale;
    scales.push(scale);
    // For the gate, section the immediate context at +/-98 m on the south
    // view. Otherwise the seven separate towers hide the actual end elevation.
    const extent = orient ? (side ? 98 : 219) : 1199;
    const c = new T.OrthographicCamera(
      -w / (2 * scale),
      w / (2 * scale),
      h / (2 * scale),
      -h / (2 * scale),
      1200 - extent,
      1200 + extent,
    );
    if (plan) c.up.set(0, 0, -1);
    model.position.copy(center).multiplyScalar(-1);
    if (orient) model.position.set(0, -150.9, side ? -79 : 0);
    if (plan) c.position.set(0, 1200, 0);
    else if (side || (!orient && i === 1)) c.position.set(1200, 0, 0);
    else c.position.set(0, 0, views[i] === "east" ? -1200 : 1200);
    c.lookAt(0, 0, 0);
    c.updateProjectionMatrix();
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
    renderer.render(scene, c);
  }
  const sheet = document.createElement("canvas");
  sheet.width = width;
  sheet.height = height;
  const paper = sheet.getContext("2d")!;
  paper.drawImage(canvas, 0, 0);
  paper.strokeStyle = "#c5ccd0";
  paper.lineWidth = 2;
  paper.beginPath();
  if (wide) {
    paper.moveTo(52, 575);
    paper.lineTo(2636, 575);
    paper.moveTo(panels[1][0] - 29, 48);
    paper.lineTo(panels[1][0] - 29, 535);
  } else
    for (const x of [900, 1788]) {
      paper.moveTo(x, 40);
      paper.lineTo(x, 1112);
    }
  paper.stroke();
  const triangles = model.geometry.index!.count / 3;
  model.material.dispose();
  model.geometry.dispose();
  renderer.renderLists.dispose();
  if (renderer.getContext().isContextLost()) throw Error("WebGL context lost");
  return {
    id,
    views,
    triangles,
    metres: size.toArray(),
    pixelsPerMetre: scales,
    png: sheet.toDataURL().split(",")[1]!,
  };
}
declare global {
  interface Window {
    projectSuzhou: typeof project;
  }
}
window.projectSuzhou = project;
