import * as T from "three";
import type { Game } from "./game";
import { grid, terrainHeight } from "./relief";
import { map, type Outline } from "./geography";
import { sections, stand, standPoint } from "./shangxian";
import { reservoirLink } from "./reservoir-loop";
import { paving } from "./paving";
import { overviewShade } from "./terrain";
import { studyLight } from "./light-study";

import { lawYard } from "./law-courts-plan";
import { fieldOutline } from "./haiyun-sports";
import { rangeOutline } from "./golf-plan";
import { mappedYards } from "./mapped-lots";
import { haibinLinks } from "./haibin-links";
import { dananYard } from "./danan-kindergarten";
import { crowns, randomSequence } from "./crown-atlas";

function paint(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c.getContext("2d", { willReadFrequently: true })!;
}

function* siteMaps(game: Game) {
  const w = grid.cols * grid.step,
    d = grid.rows * grid.step;
  const ctx = paint(w / 2, d / 2);
  ctx.scale(0.5, 0.5);
  ctx.translate(-grid.x, -grid.z);
  ctx.lineJoin = ctx.lineCap = "round";
  const path = (p: Outline) => {
    ctx.beginPath();
    for (const [x, z] of p) ctx.lineTo(x, z);
  };
  const clear = (p: Outline, margin: number) => {
    path(p);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = margin * 2;
    ctx.stroke();
  };
  ctx.fillStyle = "#fff";
  path(map.land);
  ctx.fill();
  ctx.fillStyle = ctx.strokeStyle = "#000";
  for (const p of map.sand) clear(p, 6);
  for (const [id, p] of map.water) clear(p, id === 152570681 ? 5.6 : 2.7);
  clear(rangeOutline, 7);
  clear(dananYard, 4);
  for (const ring of mappedYards) clear(ring, 3.3);
  // The dining room has walk-through walls. Thin wall collisions alone
  // do not mask its roof from the canopy atlas.
  clear(
    [
      [1136, -354],
      [1172, -354],
      [1172, -330],
      [1136, -330],
    ],
    4.5,
  );
  // Leave the courtyard and the southern library approach open.
  clear(
    [
      [1069, -294],
      [1156, -306],
      [1156, -289],
      [1126, -262],
      [1071, -259],
    ],
    3.5,
  );
  ctx.lineWidth = 7;
  for (const [x, z, u, v] of haibinLinks) {
    path([
      [x, z],
      [u, v],
    ]);
    ctx.stroke();
  }
  clear(fieldOutline, 7);
  clear(lawYard, 4);
  for (const [id, p] of map.fields) clear(p, id === 152570610 ? 9 : 6);
  for (const [id, width, , line] of paving) {
    if (id === 151338217) continue;
    path(line);
    // At this scale a single broad crown can hide a whole bend. Keep
    // the dam steps, the timber walk and the access road in view.
    const rim = id === 152570609 || id === 127162425;
    ctx.lineWidth = width + (rim ? 20 : width >= 6 ? 11 : 7);
    ctx.stroke();
  }
  const tierEdge = (depth: number): Outline =>
    sections.map(([s]) => {
      const { x, z } = standPoint(s, depth);
      return [x, z];
    });
  clear([...tierEdge(0), ...tierEdge(stand.landing + stand.run).reverse()], 3);
  path(reservoirLink);
  ctx.lineWidth = 15;
  ctx.stroke();
  for (let i = 0; i < game.obstacles.length; i++) {
    if (i % 256 === 0) yield;
    const b = game.obstacles[i]!;
    if (b.height < 1.8 || Math.max(b.w, b.d) < 1.9) continue;
    if (b.outline) clear(b.outline, b.height > 8 ? 5 : 3.2);
    else ctx.fillRect(b.x - b.w * 0.5 - 2, b.z - b.d * 0.5 - 2, b.w + 4, b.d + 4);
  }
  // Ceremonial approaches, open courts, outdoor athletics and the bathing beach.
  for (const [x, z, r] of [
    [89, -330, 30],
    [-101, -333, 27],
    [-810, -106, 11],
    [-745, -510, 31],
    [-752, -70, 31],
    [-975, -253, 26],
    [-480, -108, 32],
    [-720, -325, 53],
    [-713, -282, 17],
    [-690, -334, 22],
    [-735, 53, 32],
    [-452, -56, 30],
    [-283, 161, 23],
    [-617, -331, 18],
    [-590, -185, 13],
    [-310, -125, 23],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  for (const [x, z, dx, dz, yaw] of [
    [-212, 164, 44, 43, 0],
    [-975, -93, 203, 116, 1.12],
    [-735, 98, 230, 125, -0.19],
    [-748, -336, 80, 137, 1.16],
    [-120, 207, 114, 68, -0.1],
    [126, -294, 51, 36, 1.05],
    [1110, -297, 52, 28, 0.13],
  ] as const) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-yaw);
    ctx.fillRect(-dx / 2, -dz / 2, dx, dz);
    ctx.restore();
  }
  yield;
  const data = ctx.getImageData(0, 0, w / 2, d / 2).data;
  yield;
  // Red holds ground occlusion. Green is a smooth shoreline depth proxy,
  // deliberately independent of the measured road and lake heights.
  ctx.fillStyle = "#fff";
  ctx.fillRect(grid.x, grid.z, w, d);
  ctx.lineJoin = "round";
  // Project broad structures onto the site. This low frequency shade
  // holds up on mobile and in the distance beyond the shadow cascades.
  ctx.fillStyle = "#9cffff";
  for (let i = 0; i < game.obstacles.length; i++) {
    if (i % 256 === 0) yield;
    const b = game.obstacles[i]!;
    if (b.height < 5 || Math.min(b.w, b.d) < 9) continue;
    const points =
      b.outline ??
      ([
        [b.x - b.w * 0.5, b.z - b.d * 0.5],
        [b.x + b.w * 0.5, b.z - b.d * 0.5],
        [b.x + b.w * 0.5, b.z + b.d * 0.5],
        [b.x - b.w * 0.5, b.z + b.d * 0.5],
      ] as Outline);
    const h = Math.min(70, b.height) * 0.68;
    const sx = -h * 0.326,
      sz = -h * 1.14;
    let prev = points.at(-1)!;
    for (const next of points) {
      const [x, z] = prev,
        [u, v] = next;
      path([
        [x, z],
        [u, v],
        [u + sx, v + sz],
        [x + sx, z + sz],
      ]);
      ctx.fill();
      prev = next;
    }
  }
  for (let i = 0; i < game.obstacles.length; i++) {
    if (i % 256 === 0) yield;
    const b = game.obstacles[i]!;
    if (b.height < 3 || Math.min(b.w, b.d) < 5) continue;
    if (b.outline) {
      path(b.outline);
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
    }
    ctx.strokeStyle = "rgba(0,255,255,.18)";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  // Water always remains outside the placement mask, even on the dam.
  for (const [id, ring] of map.water) {
    if (id !== 177695044 && id !== 152570681) continue;
    for (const p of [ring, ...(map.waterHoles[id] ?? [])]) {
      path(p);
      ctx.closePath();
      ctx.strokeStyle = "#ff00ff29";
      for (let n = 1; n <= 12; n++) {
        ctx.lineWidth = n * 3.8;
        ctx.stroke();
      }
    }
  }
  const { width, height } = ctx.canvas;
  yield;
  const rgba = ctx.getImageData(0, 0, width, height).data;
  return { data, rgba, width, height };
}

type SiteMaps = {
  data: Uint8ClampedArray;
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
};

// Keep the generator's seed stream and rasterise the shadows at the original
// double precision before rounding the positions for the GPU. Packing each
// accepted tree here avoids tens of thousands of temporary objects.
export function* planting({ data, rgba, width, height }: SiteMaps, high: boolean) {
  // Rasterise canopy shadows into the red channel. A single compound
  // path with tens of thousands of circles can stall WebKit's GPU process
  // at texture upload. Keep shoreline depth in green intact.
  function shadow(tx: number, tz: number, radius: number) {
    const x = (tx - radius * 0.24 - grid.x) * 0.5 - 0.5;
    const z = (tz - radius * 0.55 - grid.z) * 0.5 - 0.5;
    const outer = radius * 0.5 + 1;
    for (let j = Math.max(0, Math.ceil(z - outer)); j <= Math.min(height - 1, z + outer); j++) {
      const dz = (j - z) ** 2;
      for (let i = Math.max(0, Math.ceil(x - outer)); i <= Math.min(width - 1, x + outer); i++) {
        const d = Math.sqrt((i - x) ** 2 + dz);
        const k = (j * width + i) * 4;
        const edge = Math.min(1, Math.max(0, (outer - d) * 0.72));
        rgba[k] = Math.min(rgba[k]!, 255 - 186 * edge);
      }
    }
  }
  const r = randomSequence(10197);
  const gap = high ? 6.15 : 8.3;
  const west = -2140,
    east = 1670,
    north = -1250,
    south = 760;
  const capacity = Math.ceil((east - west) / gap) * Math.ceil((south - north) / gap);
  const centres = new Float32Array(capacity * 4);
  const traits = new Float32Array(capacity * 2);
  let count = 0;
  for (let j = north; j < south; j += gap) {
    yield;
    for (let i = west; i < east; i += gap) {
      const x = i + (r() - 0.5) * gap * 0.96,
        z = j + (r() - 0.5) * gap * 0.96;
      const k = Math.floor((x - grid.x) / 2) + Math.floor((z - grid.z) / 2) * width;
      if (data[k * 4]! < 135) continue;
      const y = terrainHeight(x, z);
      if (y < 1.4) continue;
      // The reservoir hills and north ridge are wooded. Low towns have
      // smaller groves, leaving daylight between buildings.
      const wooded = y > 31 || z < -747 || (x > 110 && x < 648 && z < -60);
      const variation =
        Math.sin(z * 0.048 + x * 0.033) * 0.14 +
        Math.cos(x * 0.026 - z * 0.053) * 0.18 +
        Math.sin(x * 0.111 + z * 0.104) * 0.12;
      const density = wooded
        ? 0.948 + variation * 0.32
        : (x < -1300 || x > 1240 ? 0.26 : z > 60 ? 0.43 : 0.62) + variation;
      if (r() > density) continue;
      const radius = (wooded ? 5.12 : 3.2) + r() * (wooded ? 5.18 : 4.1);
      const size = radius * (high ? 1 : 1.13);
      centres[4 * count] = x;
      centres[4 * count + 1] = y + size * (0.94 + r() * 0.48);
      centres[4 * count + 2] = z;
      centres[4 * count + 3] = size;
      traits[2 * count] = r() * 0.68 + 0.13 + variation * 0.33 + (wooded ? 0 : 0.07);
      traits[2 * count + 1] = Math.floor(r() * 9);
      count++;
      shadow(x, z, size);
    }
  }
  const image = new T.DataTexture(new Uint8Array(rgba.buffer), width, height);
  image.magFilter = T.LinearFilter;
  image.minFilter = T.LinearMipmapLinearFilter;
  image.generateMipmaps = true;
  image.needsUpdate = true;
  image.flipY = false;
  const atlas = yield* crowns();
  return {
    image,
    atlas,
    count,
    centres: centres.slice(0, 4 * count),
    traits: traits.slice(0, 2 * count),
  };
}

function* prepare(game: Game, high: boolean) {
  const maps = yield* siteMaps(game);
  return yield* planting(maps, high);
}

function yieldForInput() {
  const tasks = (window as Window & { scheduler?: { yield?(): Promise<void> } }).scheduler;
  return tasks?.yield?.() ?? new Promise<void>((resolve) => setTimeout(resolve, 0));
}

export async function aerialForest(
  scene: T.Scene,
  game: Game,
  high: boolean,
  wanted: () => boolean,
) {
  // Nothing touches the scene or shared uniforms while the player can still
  // leave mid-build. Yield to input without waiting an entire frame per row.
  if (!wanted()) return;
  const work = prepare(game, high);
  let start = performance.now();
  let step = work.next();
  while (!step.done) {
    if (performance.now() - start >= 5) {
      await yieldForInput();
      if (!wanted()) return;
      start = performance.now();
    }
    step = work.next();
  }
  const { centres, traits, count, image, atlas } = step.value;
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("site", new T.InstancedBufferAttribute(centres, 4));
  g.setAttribute("traits", new T.InstancedBufferAttribute(traits, 2));
  g.instanceCount = count;
  const m = new T.ShaderMaterial({
    uniforms: { ...studyLight, weight: overviewShade.siteWeight, atlas: { value: atlas } },
    vertexShader: `
      attribute vec4 site;
      attribute vec2 traits;
      uniform float weight;
      varying vec2 texturePoint;
      varying vec2 pos;
      varying float hue,dist;
      void main(){
        vec4 point=viewMatrix*vec4(site.xyz,1.);
        float size=site.w*smoothstep(0.,.72,weight);
        float aspect=fract(17.73*traits.x);
        point.xy+=position.xy*size*vec2(1.05+.19*aspect,1.09-.28*aspect);
        gl_Position=projectionMatrix*point;
        pos=position.xy;
        texturePoint=((pos*.49+.5)+vec2(mod(traits.y,3.),floor(traits.y/3.)))/3.;
        hue=traits.x;
        dist=-point.z;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform vec3 keyDirection;
      uniform float nightWeight,cloudWeight,amberWeight;
      varying vec2 texturePoint;
      varying vec2 pos;
      varying float hue,dist;
      void main(){
        vec4 tex=texture2D(atlas,texturePoint,-.92);
        if(tex.a<.34)discard;
        vec3 leaf=tex.rgb/tex.a;
        vec2 xy=leaf.rg*2.-1.;
        vec3 norm=normalize(vec3(xy,sqrt(max(.001,1.-dot(xy,xy)))));
        vec3 light=mat3(viewMatrix)*keyDirection;
        float lambert=clamp(dot(norm,light)+.16,0.,1.);
        float exposure=clamp(1.1*leaf.b,0.,1.);
        vec3 tint=mix(vec3(.007,.041,.011),vec3(.079,.175,.031),hue*hue);
        float volume=(.30+1.16*lambert)*(.22+1.96*exposure)*(.87+.40*pos.y);
        vec3 color=tint*volume;
        color+=vec3(.0008,.003,.002);
        color=mix(color,vec3(.20,.34,.44),smoothstep(1480.,3400.,dist)*.56);
        color*=mix(vec3(1.),vec3(1.27,.65,.37),amberWeight);
        color*=mix(vec3(1.),vec3(.74,.85,.98),cloudWeight);
        color*=mix(vec3(1.),vec3(.052,.079,.16),nightWeight);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.name = "思明 · 山林与庭院树冠";
  overviewShade.siteMap.value = image;
  scene.add(mesh);
  return {
    count,
    update(camera: T.Camera) {
      const { x, y, z } = camera.position;
      const height = y - terrainHeight(x, z);
      overviewShade.siteWeight.value = T.MathUtils.smoothstep(height, 30, 92);
      mesh.visible = overviewShade.siteWeight.value > 0.01;
    },
  };
}
