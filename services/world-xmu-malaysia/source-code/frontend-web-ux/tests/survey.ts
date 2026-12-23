import * as T from "three";
import { places } from "../src/places";
import { layout, swatches, vertexAddress, fragmentAddress } from "../src/cladding";
import { createWorld } from "../src/world";
import { groundPlan } from "../src/paving";
import type { UV } from "../src/survey";
import { teachingRows } from "../src/districts";

// Reserved corridors in the original planting survey extend under the
// lawns in front of the teaching halls. They control where the automatic
// planting can start, independently of the finished paving above them.
const clearances: UV[][] = [
  [
    [905, 1527],
    [1039, 1440],
    [1190, 1460],
    [1382, 1491],
    [1562, 1480],
    [1700, 1496],
    [1929, 1550],
    [2120, 1656],
    [2224, 1792],
    [2438, 2011],
  ],
  [
    [1240, 1449],
    [1434, 1495],
    [1550, 1530],
    [1688, 1556],
    [1857, 1632],
    [2211, 1934],
    [2318, 2065],
    [2412, 2141],
  ],
  [
    [1342, 1621],
    [1522, 1660],
    [1594, 1698],
    [1708, 1720],
    [1761, 1755],
    [2000, 1868],
    [2133, 1948],
    [2261, 2051],
    [2416, 2000],
    [2546, 1976],
  ],
  [
    [1398, 1514],
    [1491, 1453],
    [1738, 1492],
    [1898, 1445],
    [2088, 1409],
    [2214, 1504],
    [2227, 1646],
    [2312, 1742],
    [2459, 1875],
    [2599, 1964],
    [2507, 2063],
    [2309, 2142],
    [2213, 2174],
  ],
  ...teachingRows,
];
const easternEdge: UV[] = [
  [2205, 2119],
  [2299, 2098],
  [2470, 2048],
  [2664, 2009],
];

// Record the prepared beds once, before the trail markings. Canvas
// antialiasing and the compact rendering tier must not move a single trunk.
function plantingRuns() {
  const sheet = document.createElement("canvas");
  sheet.width = 1216;
  sheet.height = 768;
  const ctx = sheet.getContext("2d")!;
  ctx.drawImage(groundPlan({ clearances, easternEdge }), 0, 0, sheet.width, sheet.height);
  const image = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
  const runs: number[] = [];
  let last = true,
    count = 0;
  for (let i = 0; i < image.length; i += 4) {
    const grass = image[i + 1]! > Math.max(image[i]!, image[i + 2]!) + 13;
    if (grass !== last || count === 65535) {
      runs.push(count);
      if (grass === last) runs.push(0);
      count = 0;
      last = grass;
    }
    count++;
  }
  runs.push(count);
  return runs;
}

// Only used by the offline survey. A non-MSAA buffer retains exact integer IDs
// at the edges of the thin mullions and the vegetation immediately behind them.
async function inspect() {
  const canvas = document.querySelector("canvas")!;
  const codes = ["", ...places.map((p) => p.code)];
  const owners = new Map<string, number[]>();
  const { renderer, buildings, scene, ortho, render, land, light } = await createWorld(
    canvas,
    "survey",
    (name, code) => {
      const id = codes.indexOf(code);
      if (id < 0 || id > 255) throw Error("Invalid place " + code);
      if (!owners.has(name)) owners.set(name, []);
      owners.get(name)!.push(id);
    },
  );
  const w = innerWidth,
    h = innerHeight;
  if (canvas.width !== w || canvas.height !== h || devicePixelRatio !== 1)
    throw Error("Survey requires DPR 1");
  const meta = layout(buildings.root);
  render(
    { x: 0, y: 2, z: 0, pitch: 0, yaw: 0 },
    { u: 2432, v: 1536, zoom: w / 4864, turn: 0, elevation: 0 },
    0,
    0,
  );
  const target = new T.WebGLRenderTarget(w, h, { samples: 0 });
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader:
      vertexAddress +
      `
    void main(){
      vBay=bay;
      vLocal=position;
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
    fragmentShader:
      fragmentAddress +
      `
    void main(){
      int idx=address();
      gl_FragColor=vec4(vec3(idx&255,(idx>>8)&255,(idx>>16)&255)/255.,1.);
    }`,
  });
  for (const node of buildings.root.children) if (node instanceof T.Mesh) node.material = material;
  const zero = new T.MeshBasicMaterial({ color: 0 });
  land.mesh.material = zero as unknown as T.ShaderMaterial;
  renderer.setRenderTarget(target);
  function capture(nodes: T.Object3D[], name: string) {
    const group = new T.Scene();
    group.background = new T.Color(0);
    for (const mesh of nodes) group.add(mesh);
    renderer.render(group, ortho);
    const data = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, data);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!,
      out = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++)
      out.data.set(data.subarray((h - y - 1) * w * 4, (h - y) * w * 4), y * w * 4);
    ctx.putImageData(out, 0, 0);
    for (const mesh of nodes) scene.add(mesh);
    return { name, url: c.toDataURL() };
  }
  const images = [
    capture([buildings.root, land.mesh], "bays"),
    { name: "paving", url: land.plan.toDataURL() },
  ];
  // Keep the exact same depth tests and draw order. Red identifies the
  // site, green the model material and blue the physical upward direction.
  const identity = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
    attribute float place;
    attribute vec4 illustration;
    flat out vec2 id;
    varying vec3 face;
    void main(){
      id=vec2(place,illustration.w+1.);
      mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
       m=m*instanceMatrix;
      #endif
      face=transpose(inverse(mat3(m)))*normal;
      gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);
    }`,
    fragmentShader: `
    flat in vec2 id;
    varying vec3 face;
    void main(){
     gl_FragColor=vec4(id/255.,step(.53,abs(normalize(face).y)),1.);
    }`,
  });
  for (const node of buildings.root.children)
    if (node instanceof T.Mesh) {
      const ids = owners.get(node.name)!;
      const instanced = node instanceof T.InstancedMesh;
      const n = instanced ? node.count : node.geometry.getAttribute("position").count / 3;
      if (!ids || ids.length !== n) throw Error("Ownership mismatch on " + node.name);
      const attrib = instanced
        ? new T.InstancedBufferAttribute(Float32Array.from(ids), 1)
        : new T.Float32BufferAttribute(
            ids.flatMap((id) => [id, id, id]),
            1,
          );
      node.geometry.setAttribute("place", attrib);
      node.material = identity;
    }
  images.push(capture([buildings.root, land.mesh], "geometry"));
  renderer.setRenderTarget(null);
  target.dispose();
  light.sky.visible = false;
  return { meta: { ...meta, w, h, swatches, codes }, images };
}
Object.assign(window, { inspect: location.search === "?beds" ? plantingRuns() : inspect() });
