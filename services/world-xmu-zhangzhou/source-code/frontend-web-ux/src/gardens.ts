import * as T from "three";
import { type Light } from "./daylight";
import { broadleaf, distantCrown, palm, type Species, type Tier } from "./plants";
import { sizes, type Plant } from "./plantings";
function bark(light: Light) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, map: light.bark.value });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
   diffuseColor.rgb*=.33+1.31*texture2D(map,vMapUv).r;
  `,
    );
  };
  return mat;
}
function foliage(light: Light, isPalm: boolean, near: boolean) {
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    alphaTest: near ? 0.38 : 0.29,
    side: T.DoubleSide,
    map: (isPalm ? light.palmMap : near ? light.leafMap : light.branchMap).value,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = light.dusk;
    shader.uniforms.mapMode = light.mapMode;
    shader.fragmentShader =
      "uniform float dusk;\nuniform float mapMode;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
   #include <map_fragment>
   diffuseColor.rgb *= ${isPalm ? "vec3(4.25,3.63,4.74)" : "vec3(4.2,3.43,4.87)"};
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
    // Sun passing through the pinnae also illuminates their lower sides.
    outgoingLight+=diffuseColor.rgb*(.14-.087*dusk);
    outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.27,.52,.21))),.13);
    if(mapMode>.5)outgoingLight=diffuseColor.rgb*.95;
    #include <opaque_fragment>
  `,
        );
  };
  mat.customProgramCacheKey = () => (isPalm ? "frond" : "broad");
  return mat;
}

export function gardens(trees: Plant[], light: Light, small: boolean) {
  const root = new T.Group();
  const wood = bark(light);
  const fronds = foliage(light, true, true),
    leaves = foliage(light, false, true),
    bough = foliage(light, false, false);
  type Group = { trunks: T.InstancedMesh; leaves: T.InstancedMesh };
  type Forest = { groups: Group[]; trees: { plant: Plant; matrix: T.Matrix4; tint: T.Color }[] };
  const stands = new Map<Species, Forest>();
  for (const plant of trees) {
    const { species, x, y, z, height, direction, value } = plant;
    let stand = stands.get(species);
    if (!stand) {
      stand = { groups: [], trees: [] };
      stands.set(species, stand);
    }
    const m = new T.Matrix4().makeRotationY(direction);
    const factor = height / sizes[species];
    const w = factor * (0.89 + 0.11 * value);
    const tint = new T.Color().setRGB(1.09 * value, 0.78 * value, 1.11 * value);
    if (plant.tone === 1) tint.setRGB(3.8 * value, 1.68 * value, 0.8 * value);
    if (plant.tone === 2) tint.setRGB(5.46 * value, 0.34 * value, 1.31 * value);
    m.scale(new T.Vector3(w, factor, w));
    m.setPosition(x, y, z);
    stand.trees.push({ plant, matrix: m, tint });
  }
  for (const [species, stand] of stands) {
    const tall = species === "bay" || species === "laurel" || species === "banyan";
    for (let i = 0; i < (tall ? 4 : 3); i++) {
      const tier = i as Tier;
      const mesh =
        i === 3
          ? distantCrown(species)
          : species === "palm"
            ? palm(tier)
            : broadleaf(species, tier);
      const trunks = new T.InstancedMesh(mesh.wood, wood, stand.trees.length);
      const foliage = species === "palm" ? fronds : tier === 0 ? leaves : bough;
      const leavesMesh = new T.InstancedMesh(mesh.leaf, foliage, stand.trees.length);
      leavesMesh.instanceColor = new T.InstancedBufferAttribute(
        new Float32Array(stand.trees.length * 3),
        3,
      );
      leavesMesh.instanceColor.setUsage(T.DynamicDrawUsage);
      for (const part of [trunks, leavesMesh]) {
        part.castShadow = i < 2;
        part.receiveShadow = true;
        part.frustumCulled = false;
        part.instanceMatrix.setUsage(T.DynamicDrawUsage);
        part.name = "grove-" + species + "-" + tier;
        root.add(part);
      }
      stand.groups.push({ trunks, leaves: leavesMesh });
    }
  }
  const prev = new T.Vector3(1e6, 1e6, 1e6);
  let prevMap = false;
  const space = new T.Frustum();
  const inv = new T.Matrix4();
  const sphere = new T.Sphere();
  const before = new T.Quaternion();
  return {
    root,
    trees,
    update(eye: T.Vector3, camera: T.Camera, map: boolean) {
      camera.updateMatrixWorld();
      if (
        !map &&
        !prevMap &&
        prev.distanceToSquared(eye) < 9 &&
        before.angleTo(camera.quaternion) < 0.07
      )
        return;
      prev.copy(eye);
      before.copy(camera.quaternion);
      prevMap = map;
      space.setFromProjectionMatrix(
        inv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      for (const { trees, groups } of stands.values()) {
        for (const g of groups) g.trunks.count = g.leaves.count = 0;
        for (const { plant, matrix, tint } of trees) {
          const { x, z, y, height: h } = plant;
          const d = eye.distanceTo(sphere.center.set(x, y + h * 0.55, z));
          if (plant.species === "shrub" && d > (small ? 179 : 312)) continue;
          const ratio = d / Math.max(h, 3.7);
          const reach = small ? 0.69 : 1;
          if (!map && d > (small ? 735 : 1190) && ratio > 50) continue;
          sphere.radius = h * 0.98 + (map ? 2 : d * 0.097 + 7);
          if ((d > 167 || map) && !space.intersectsSphere(sphere)) continue;
          const near = ratio < reach * 4.3;
          const visible = !near || d < 12 || space.intersectsSphere(sphere);
          const distant = groups.length === 4 && ratio > reach * 24 && d > (small ? 268 : 394);
          const tier = map ? 2 : distant ? 3 : near && visible ? 0 : ratio < reach * 14 ? 1 : 2;
          const g = groups[tier]!;
          g.trunks.setMatrixAt(g.trunks.count++, matrix);
          g.leaves.setColorAt(g.leaves.count, tint);
          g.leaves.setMatrixAt(g.leaves.count++, matrix);
        }
        for (const g of groups) {
          for (const mesh of [g.trunks, g.leaves]) {
            mesh.visible = mesh.count !== 0;
            if (!mesh.visible) continue;
            mesh.instanceMatrix.clearUpdateRanges();
            mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
            mesh.instanceMatrix.needsUpdate = true;
          }
          const tint = g.leaves.instanceColor!;
          if (g.leaves.visible) {
            tint.clearUpdateRanges();
            tint.addUpdateRange(0, g.leaves.count * 3);
            tint.needsUpdate = true;
          }
        }
      }
    },
  };
}
