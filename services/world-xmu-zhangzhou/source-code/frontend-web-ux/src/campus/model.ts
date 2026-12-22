import { aerialSite, siteOf, type Site } from "../landmark-sites";
import type { LandmarkStream } from "../landmark-stream";
import { hideOwners } from "../instance-filter";
import { readMassing } from "../massing";
import * as T from "three";
import {
  across,
  down,
  width,
  height,
  resolution,
  xMin,
  zMin,
  terrainIndices,
  type Land,
} from "../land";
import { crossings } from "../crossings";
import { wings, pool } from "../survey";
import type { Plant } from "../plantings";
import type { CampusCamera } from "./camera";

export type Layers = { color: boolean; trees: boolean; cut: boolean; labels: boolean };

// The cartographic artwork is tied to one oblique projection. For an orbit
// use the walking surface itself, including the same cut banks and roads.
function terrain(land: Land) {
  const colors = [
    0xe9e8df, 0xb1c88d, 0xe7ddcc, 0x999c98, 0x58abae, 0xc97855, 0x82b479, 0xddd1b7, 0x8abb92,
    0x569f85, 0x6abcca, 0xf4daac, 0x86a972, 0xc8bfb2,
  ];
  const palette = colors.map((v) => (v >> 16) | (v & 0xff00) | ((v & 255) << 16) | 0xff000000);
  palette[0] = 0;
  const cells = new Uint32Array(land.data.length);
  for (let i = 0; i < cells.length; i++) cells[i] = palette[land.data[i]!]!;
  // The reflecting pool has its own collider in Land.water, outside the
  // raster classes. Render its water below the stone deck and coping.
  const i0 = Math.floor((pool.x - pool.w / 2 - xMin) / resolution);
  const j0 = Math.floor((pool.z - pool.d / 2 - zMin) / resolution);
  for (let j = j0; j < j0 + pool.d / resolution; j++)
    cells.fill(palette[4]!, j * width + i0, j * width + i0 + Math.round(pool.w / resolution));
  const cover = new T.DataTexture(new Uint8Array(cells.buffer), width, height);
  cover.magFilter = T.LinearFilter;
  cover.minFilter = T.LinearMipmapLinearFilter;
  cover.generateMipmaps = true;
  cover.colorSpace = T.SRGBColorSpace;
  cover.needsUpdate = true;
  const g = new T.PlaneGeometry(width * resolution, height * resolution, across, down);
  g.rotateX(-Math.PI / 2);
  g.translate(xMin + (width * resolution) / 2, 0, zMin + (height * resolution) / 2);
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, land.heights[i]! - 0.08);
    uv.setY(i, 1 - uv.getY(i));
  }
  g.setIndex(terrainIndices(land.heights));
  g.computeVertexNormals();
  const surface = new T.Mesh(g, new T.MeshLambertMaterial({ map: cover, alphaTest: 0.5 }));
  surface.receiveShadow = true;
  const bridges = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ color: 0xe3c49f }),
    crossings.length,
  );
  const m = new T.Matrix4();
  crossings.forEach((p, i) => {
    m.makeRotationY(p.yaw)
      .scale(new T.Vector3(p.length, 0.45, p.width))
      .setPosition(p.x, 0.23, p.z);
    bridges.setMatrixAt(i, m);
  });
  surface.add(bridges);
  return surface;
}

// Use the original Sculta surfaces, transforms, owner IDs and apertures.
// Re-batch just the large structural elements across districts. A tap
// intersects the same triangles that were drawn, including curved facades.
function structures(source: T.Group) {
  const batches = new Map<
    string,
    { base: T.BufferGeometry; indices: number[]; matrices: number[]; colors: number[] }
  >();
  const selected = { value: 0 };
  const white = { value: 1 };
  const material = new T.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.selected = selected;
    shader.uniforms.white = white;
    shader.vertexShader =
      "attribute float wing; uniform float selected,white;\n" +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        `#include <color_vertex>
      vColor.rgb = mix(vColor.rgb, vec3(.98,.958,.89), white);
      if (wing==selected && selected>0.) vColor.rgb = mix(vColor.rgb, vec3(1.,.44,.08),.62);`,
      );
  };
  for (const part of source.children) {
    if (!(part instanceof T.InstancedMesh) || !part.name.endsWith("-0")) continue;
    const info = part.geometry.getAttribute("surfaceInfo");
    let group = batches.get(part.name);
    if (!group) {
      group = { base: part.geometry, indices: [], matrices: [], colors: [] };
      batches.set(part.name, group);
    }
    const m = part.instanceMatrix.array,
      rgb = part.instanceColor!.array;
    // The player may already have hidden a district. Copy all instances,
    // including the ones outside the active walking draw range.
    for (let i = 0; i < info.count; i++) {
      const w = info.getY(i),
        h = info.getZ(i),
        d = info.getW(i);
      const id = info.getX(i) >> 4;
      const size = Math.max(w * d, w * h, d * h);
      if (size < (id === 1 || id > wings.length ? 2 : 10)) continue;
      // Gate, colonnades and pool share a non-building survey owner.
      const z = m[16 * i + 14]!;
      group.indices.push(id <= wings.length ? id : z > 130 ? id : z < 25 ? id + 1 : id + 2);
      for (let k = 0; k < 16; k++) group.matrices.push(m[16 * i + k]!);
      for (let k = 0; k < 3; k++) group.colors.push(rgb[3 * i + k]!);
    }
  }
  const solids: T.InstancedMesh[] = [];
  for (const { base, indices, matrices, colors } of batches.values()) {
    if (!indices.length) continue;
    const g = new T.BufferGeometry();
    g.setIndex(base.index);
    g.setAttribute("position", base.getAttribute("position"));
    g.setAttribute("normal", base.getAttribute("normal"));
    g.setAttribute("wing", new T.InstancedBufferAttribute(Float32Array.from(indices), 1));
    const mesh = new T.InstancedMesh(g, material, indices.length);
    mesh.instanceColor = new T.InstancedBufferAttribute(Float32Array.from(colors), 3);
    mesh.instanceMatrix.array.set(matrices);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    solids.push(mesh);
  }
  const outline = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0x9c3818 }),
  );
  outline.renderOrder = 1;
  const edges = new Map<T.BufferGeometry, T.BufferAttribute>();
  const matrix = new T.Matrix4(),
    point = new T.Vector3();
  let lastSurface: T.Mesh | undefined;
  function highlight(id: number, surface?: T.Mesh) {
    if (selected.value === id && surface === lastSurface) return;
    lastSurface = surface;
    selected.value = id;
    outline.visible = id > 0 && !surface?.name.startsWith("landmark-");
    if (!outline.visible) return;
    const coords: number[] = [];
    if (surface) {
      const ids = surface.geometry.getAttribute("wing");
      const pos = surface.geometry.getAttribute("position");
      const face: number[] = [];
      for (let i = 0; i < ids.count; i++) {
        if (ids.getX(i) === id) face.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      }
      if (face.length) {
        const subset = new T.BufferGeometry().setAttribute(
          "position",
          new T.Float32BufferAttribute(face, 3),
        );
        const lines = new T.EdgesGeometry(subset, 28);
        coords.push(...lines.getAttribute("position").array);
        subset.dispose();
        lines.dispose();
      }
    }
    for (const mesh of solids) {
      const g = mesh.geometry;
      const ids = g.getAttribute("wing");
      for (let i = 0; i < mesh.count; i++) {
        if (ids.getX(i) !== id) continue;
        let lines = edges.get(g);
        if (!lines) {
          lines = new T.EdgesGeometry(g, 30).getAttribute("position") as T.BufferAttribute;
          edges.set(g, lines);
        }
        mesh.getMatrixAt(i, matrix);
        for (let j = 0; j < lines.count; j++) {
          point.fromBufferAttribute(lines, j).applyMatrix4(matrix);
          coords.push(point.x, point.y, point.z);
        }
      }
    }
    outline.geometry.dispose();
    outline.geometry = new T.BufferGeometry();
    outline.geometry.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  }
  outline.visible = false;
  return { solids, highlight, outline, white, selected };
}

function canopy(trees: Plant[]) {
  const crowns = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial({ flatShading: true }),
    trees.length,
  );
  const matrix = new T.Matrix4(),
    size = new T.Vector3(),
    color = new T.Color();
  let n = 0;
  for (const tree of trees) {
    const { x, y, z, height: h, radius: r, value, species } = tree;
    if (h < 2 || z > 200) continue;
    matrix
      .makeRotationY(tree.direction)
      .scale(size.set(r, h * 0.37, r))
      .setPosition(x, y + h * 0.62, z);
    crowns.setMatrixAt(n, matrix);
    const hue =
      species === "palm"
        ? 0x719556
        : species === "laurel"
          ? 0x779956
          : species === "bay"
            ? 0x528054
            : 0x426f50;
    crowns.setColorAt(n++, color.setHex(hue).multiplyScalar(value));
  }
  crowns.count = n;
  crowns.castShadow = true;
  return crowns;
}

function massing(geometry: T.BufferGeometry, selected: { value: number }) {
  const material = new T.MeshLambertMaterial({ color: 0xfdfaf2 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.selected = selected;
    shader.vertexShader =
      "attribute float wing; uniform float selected; varying float activeWing;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      activeWing=wing==selected?1.:0.;
    `,
      );
    shader.fragmentShader =
      "varying float activeWing;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.44,.08),activeWing*.62);
    `,
      );
  };
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "massing";
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export function campusModel(
  land: Land,
  trees: Plant[],
  buildings: T.Group,
  small: boolean,
  landmarks: LandmarkStream,
  invalidate: () => void,
  mass?: T.BufferGeometry,
) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 9500);
  const sun = new T.DirectionalLight(0xfff6e5, 2.35);
  sun.target.position.set(0, 0, -260);
  sun.position.set(-900, 2000, 540);
  sun.shadow.mapSize.setScalar(small ? 1536 : 3072);
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.65;
  Object.assign(sun.shadow.camera, {
    left: -1310,
    right: 1310,
    bottom: -1080,
    top: 1080,
    near: 5,
    far: 4550,
  });
  sun.shadow.camera.updateProjectionMatrix();
  // Avoid a full-campus depth texture on mobile. Low-precision depth
  // comparisons in iOS WebGL can shadow even the highest roofs.
  sun.castShadow = !small;
  const ground = terrain(land);
  const { solids, highlight, white, outline, selected: current } = structures(buildings);
  let blocks = mass ? massing(mass, current) : undefined;
  if (blocks) scene.add(blocks);
  let loading = false,
    retry = 0;
  let displayed: T.Mesh | undefined;
  let desired: Site | undefined;
  const whiteOwners = new Set(siteOf.keys());
  function loadWhite() {
    if (loading || performance.now() < retry) return;
    loading = true;
    void readMassing()
      .then((geometry) => {
        blocks = massing(geometry, current);
        blocks.visible = false;
        scene.add(blocks);
        if (white.value) invalidate();
      })
      .catch(() => {
        retry = performance.now() + 15000;
      })
      .finally(() => {
        loading = false;
      });
  }
  const sky = new T.HemisphereLight(0xf2f7ff, 0xf9eedf, 1.52);
  scene.add(sun, sun.target, sky, ground, ...solids, outline);
  let forest: ReturnType<typeof canopy> | undefined;
  let previous = "";
  const ray = new T.Raycaster();
  const cursor = new T.Vector2();
  function draw(
    renderer: T.WebGLRenderer,
    view: CampusCamera,
    layers: Layers,
    selected: number,
    moving: boolean,
  ) {
    const { x, y, z, scale, yaw, pitch } = view.frame;
    const h = Math.cos(pitch) * 4500;
    camera.position.set(x - Math.sin(yaw) * h, y + Math.sin(pitch) * 4500, z + Math.cos(yaw) * h);
    camera.rotation.set(-pitch, -yaw, 0, "YXZ");
    camera.left = -view.cx / scale;
    camera.right = (innerWidth - view.cx) / scale;
    camera.top = view.cy / scale;
    camera.bottom = (view.cy - innerHeight) / scale;
    camera.updateProjectionMatrix();
    white.value = Number(!layers.color);
    if (!layers.color && !blocks) loadWhite();
    if (blocks) blocks.visible = !layers.color;
    // Don't download the buildings passed over during a long pan. Keep a
    // loaded model in view throughout a rotation and update on release.
    if (!layers.color) desired = undefined;
    else if (!moving) desired = aerialSite(view.frame, selected, innerWidth);
    const fine = landmarks.show(scene, desired, invalidate, selected);
    const mesh = layers.color ? fine : blocks;
    if (mesh !== displayed) {
      hideOwners(
        solids,
        mesh === blocks && blocks ? whiteOwners : new Set(fine ? desired?.owners : []),
      );
      displayed = mesh;
    }
    highlight(
      selected,
      siteOf.has(selected) && (mesh === blocks || desired?.owners.includes(selected))
        ? mesh
        : undefined,
    );
    const show = layers.color && layers.trees;
    if (show && !forest) {
      forest = canopy(trees);
      scene.add(forest);
    }
    if (forest) forest.visible = show;
    ground.scale.y = layers.cut ? 0.015 : 1;
    if (forest && forest.userData.cut !== layers.cut) {
      // Keep the tree crowns the same size when the hill is lowered.
      let i = 0;
      for (const tree of trees)
        if (tree.height >= 2 && tree.z <= 200)
          forest.instanceMatrix.array[i++ * 16 + 13] = tree.y * ground.scale.y + tree.height * 0.62;
      forest.instanceMatrix.needsUpdate = true;
      forest.userData.cut = layers.cut;
    }
    const lightKey = String(show) + layers.cut + (mesh?.name ?? "");
    renderer.shadowMap.needsUpdate = previous !== lightKey;
    previous = lightKey;
    renderer.setClearColor(0xeae9df);
    renderer.render(scene, camera);
    return fine ? desired!.id : (mesh?.name ?? "");
  }
  function pick(x: number, y: number) {
    ray.setFromCamera(cursor.set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), camera);
    const hit = ray.intersectObjects<T.Mesh>(displayed ? [...solids, displayed] : solids, false)[0];
    const floor = ray.intersectObject(ground, false)[0];
    if (hit && hit.distance < (floor?.distance ?? Infinity)) {
      // Instance IDs address the old batches. A refined mesh uses the
      // owning wing of the hit triangle, including open courtyards and arches.
      const id = hit.object.geometry.getAttribute("wing").getX(hit.instanceId ?? hit.face!.a);
      return { id, point: hit.point };
    }
    return { id: 0, point: floor?.point };
  }
  return { draw, pick };
}
