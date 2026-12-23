import * as T from "three";
import { downloads, type Resource } from "./downloads";
import granite from "./assets/granite.webp?url&campus";
import clay from "./assets/ceramic.webp?url&campus";
import tarmac from "./assets/tarmac.webp?url&campus";
import palm from "./assets/palm.webp?url&campus";
import bark from "./assets/bark.webp?url&campus";
import grass from "./assets/grass.webp?url&campus";
import pavers from "./assets/pavers.webp?url&campus";
import clouds from "./assets/sky.webp?url&campus";
import rain from "./assets/rain.webp?url&campus";
import spray from "./assets/spray.webp?url&campus";
import fronds from "./assets/frond.webp?url&campus";

const terrain = { uStone: granite, uTile: clay, uGrass: grass };
const foliage = { uSpray: spray, uFrond: fronds };
const vegetation = { uPalm: palm, uBark: bark, ...foliage };
const shared = { ...terrain, ...vegetation };
const textures = { ...shared, uRain: rain, uSky: clouds, uTarmac: tarmac, uPavers: pavers };
type Key = keyof typeof textures;
const allKeys = Object.keys(textures) as Key[];
const leafKeys = Object.keys(foliage) as Key[];
const treeKeys = Object.keys(vegetation) as Key[];

export function surfaces(
  renderer: T.WebGLRenderer,
  small: boolean,
  empty: T.Texture,
  changed: () => void,
) {
  const uniforms = Object.fromEntries(allKeys.map((key) => [key, { value: empty }])) as Record<
    Key,
    { value: T.Texture }
  >;
  const loaded = new Map<Key, number>(),
    loading = new Map<string, Promise<void>>();
  const anisotropy = Math.min(small ? 3 : 8, renderer.capabilities.getMaxAnisotropy());
  async function decodeTexture(bytes: ArrayBuffer) {
    const image = new Blob([bytes], { type: "image/webp" });
    if (typeof createImageBitmap === "function") {
      // Orient the pixels during decode. WebGL ignores UNPACK_FLIP_Y
      // for ImageBitmap. Leaf alpha and packed normals are data channels.
      const bitmap = await createImageBitmap(image, {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      }).catch(() => null);
      if (bitmap) {
        const map = new T.Texture(bitmap);
        map.needsUpdate = true;
        map.addEventListener("dispose", () => bitmap.close());
        return map;
      }
    }
    const url = URL.createObjectURL(image);
    try {
      return await new T.TextureLoader().loadAsync(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function offer(key: Key, full: boolean) {
    const resource: Resource = textures[key];
    const level = full || typeof resource === "string" || !resource.compact ? 2 : 1;
    if ((loaded.get(key) ?? 0) >= level) return;
    const id = key + level;
    if (!loading.has(id)) {
      const work = downloads
        .decode(resource, level === 1, decodeTexture)
        .then((texture) => {
          if ((loaded.get(key) ?? 0) >= level) {
            texture.dispose();
            return;
          }
          if (key === "uRain" || key === "uSpray" || key === "uFrond") texture.anisotropy = 4;
          else {
            texture.wrapS = T.RepeatWrapping;
            if (key !== "uSky") texture.wrapT = T.RepeatWrapping;
            texture.anisotropy = anisotropy;
          }
          const prior = uniforms[key].value;
          uniforms[key].value = texture;
          loaded.set(key, level);
          changed();
          if (prior !== empty) prior.dispose();
        })
        .finally(() => loading.delete(id));
      loading.set(id, work);
    }
    return loading.get(id);
  }
  return {
    uniforms,
    // The architectural model needs only the two leaf silhouettes.
    // Pigment, paving, glass and the ground survey belong to other views.
    silhouettes(trees = true) {
      return trees ? Promise.all(leafKeys.map((key) => offer(key, false))) : undefined;
    },
    // Keep the plants and their shadows hidden until both cutout masks
    // and, in color, the two trunk textures are decoded.
    treesReady(white: boolean) {
      return (white ? leafKeys : treeKeys).every((key) => loaded.has(key));
    },
    async prepare(map: boolean, detailed = false, trees = true) {
      const keys = map ? (Object.keys(trees ? shared : terrain) as Key[]) : allKeys;
      await Promise.all(keys.map((key) => offer(key, detailed && !small)));
    },
    // The palm and spray atlases are two small parts shared by a closer
    // map and the walk. Defer decoding until a view needs their full level.
    mapHints(trees = true) {
      return small || !trees ? [] : [palm, spray];
    },
    nearby(entrance: boolean, overhead: boolean) {
      if (small) return [];
      const keys: Key[] = overhead
        ? ["uTile", "uSky"]
        : entrance
          ? ["uStone", "uRain", "uSpray", "uFrond", "uGrass", "uTile", "uSky", "uPalm", "uBark"]
          : [
              "uGrass",
              "uPavers",
              "uRain",
              "uSpray",
              "uFrond",
              "uStone",
              "uSky",
              "uTile",
              "uTarmac",
              "uBark",
              "uPalm",
            ];
      return keys.map((key) => textures[key]);
    },
    refresh(redraw: () => void) {
      for (const key of allKeys)
        if (downloads.has(textures[key])) {
          void offer(key, true)?.then(redraw, () => {}); // Current level remains available.
        }
    },
  };
}
