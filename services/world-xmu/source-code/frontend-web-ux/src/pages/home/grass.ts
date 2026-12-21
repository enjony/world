import * as T from "three";
import { map, type Outline } from "./geography";
import { paving } from "./paving";
import { gridHeights, grid } from "./heightmap";

// One pixel per two metres. This stays on the GPU, independent of the HUD.
function plantingMask(scene: T.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = 1620;
  canvas.height = 855;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(0.5, 0.5);
  ctx.translate(1900, 1000);
  function path(p: Outline) {
    ctx.beginPath();
    for (const [x, z] of p) ctx.lineTo(x, z);
  }
  ctx.fillStyle = "#fff";
  path(map.land);
  ctx.fill();
  ctx.fillStyle = "#000";
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = 2;
  for (const polygon of [
    ...(scene.userData.pavedAreas ?? []),
    ...map.sand,
    ...map.water.map((w) => w[1]),
    ...map.fields.map((f) => f[1]),
    ...map.buildings.map((b) => b[2]),
  ]) {
    path(polygon);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  for (const islands of Object.values(map.waterHoles))
    for (const island of islands) {
      path(island);
      ctx.fill();
    }
  for (const [, width, bridge, road] of paving) {
    if (bridge) continue;
    path(road);
    ctx.lineWidth = width + 2.3;
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  // Stop furniture may arrive after the first upload. Add its footprint
  // to the same mask in a single pass, without rebuilding the lawn.
  scene.userData.clearGrass = (footprints: Outline[]) => {
    ctx.fillStyle = "#000";
    ctx.lineWidth = 2.4;
    for (const ring of footprints) {
      path(ring);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    texture.needsUpdate = true;
  };
  return texture;
}

function blades() {
  const geometry = new T.InstancedBufferGeometry();
  const positions: number[] = [],
    colors: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * 2.4;
    const x = Math.sin(angle) * 0.053,
      z = Math.cos(angle) * 0.053;
    const w = 0.148;
    positions.push(
      x - z * w,
      0,
      z + x * w,
      x + z * w,
      0,
      z - x * w,
      x * 1.71,
      0.11 + 0.033 * Math.sin(i * 4.79),
      z * 1.71,
    );
    colors.push(0.28, 0.32, 0.25, 0.29, 0.34, 0.27, 1.23, 1.14, 0.81);
    for (let j = 0; j < 3; j++) normals.push(x * 4, 1, z * 4);
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.instanceCount = 128 * 128;
  return geometry;
}

// Tile around the camera but seed each tuft by its absolute cell. The edge
// fades to zero before a row wraps, including after an instantaneous jump.
const plant = `
  #include <begin_vertex>
  vec2 cell=vec2(gl_InstanceID%128,gl_InstanceID/128)+floor(cameraPosition.xz*6.)-64.;
  vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  h=fract((h.xxy+h.yxx)*h.zyx);
  vec2 root=(cell+h.xy)/6.;
  vec2 uvGround=(root+vec2(1900.,1000.))/vec2(3240.,1710.);
  float grow=smoothstep(.39,.94,texture2D(plantable,uvGround).r);
  grow*=1.-smoothstep(6.,10.3,length(root-cameraPosition.xz));
  float angle=h.z*6.283;
  float wind=sin(dot(root,vec2(.94,.52))+seconds*2.3);
  transformed.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xz;
  transformed.xz=root+(transformed.xz+vec2(.18*wind,.09*wind)*position.y)*grow;
  // The terrain grid is split along the NE-SW diagonal. Use the same
  // barycentric weights as the CPU rather than filtering across the ridge.
  vec2 address=clamp((root-groundGrid.xy)*groundGrid.z,vec2(0.),vec2(textureSize(terrainGrid,0)-2));
  ivec2 ij=ivec2(address);
  vec2 f=fract(address);
  float ne=texelFetch(terrainGrid,ij+ivec2(1,0),0).r;
  float sw=texelFetch(terrainGrid,ij+ivec2(0,1),0).r;
  float floorY=f.x+f.y<=1.
    ? dot(vec3(1.-f.x-f.y,f.x,f.y),vec3(texelFetch(terrainGrid,ij,0).r,ne,sw))
    : dot(vec3(f.x+f.y-1.,1.-f.y,1.-f.x),vec3(texelFetch(terrainGrid,ij+ivec2(1,1),0).r,ne,sw));
  transformed.y=floorY+position.y*(.52+.48*h.z)*grow-.064;
  vColor.rgb*=.65+.46*h.y+.15*sin(root.x*1.7+root.y);
`;

export function grass(scene: T.Scene) {
  const material = new T.MeshLambertMaterial({
    color: "#849953",
    vertexColors: true,
    side: T.DoubleSide,
  });
  const groundTexture = new T.DataTexture(
    gridHeights,
    grid.cols + 1,
    grid.rows + 1,
    T.RedFormat,
    T.FloatType,
  );
  groundTexture.needsUpdate = true;
  const terrainGrid = { value: groundTexture },
    groundGrid = { value: new T.Vector3(grid.x, grid.z, 1 / grid.step) };
  const seconds = { value: 0 },
    plantable = { value: plantingMask(scene) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { seconds, plantable, terrainGrid, groundGrid });
    shader.vertexShader =
      "uniform float seconds; uniform sampler2D plantable; uniform highp sampler2D terrainGrid; uniform vec3 groundGrid;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", plant);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nnormal *= faceDirection;",
    );
  };
  const lawn = new T.Mesh(blades(), material);
  lawn.receiveShadow = true;
  lawn.frustumCulled = false;
  lawn.userData.ground = true;
  lawn.onBeforeRender = () => {
    seconds.value = performance.now() * 0.001;
  };
  scene.add(lawn);
}
