import * as T from "three";

let brush: Promise<FontFace> | undefined;
const placeholder = new T.Texture();
placeholder.colorSpace = T.SRGBColorSpace;

function lettering(
  text: string,
  aspect: number,
  bg: string,
  fg: string,
  arts: boolean,
  width: number,
) {
  const canvas = document.createElement("canvas");
  const height = Math.max(1, Math.round(512 * aspect));
  canvas.width = width;
  canvas.height = Math.max(1, Math.round(width * aspect));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(width / 512, canvas.height / height);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, height);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold " + Math.floor(height * 0.77) + 'px "Songti SC", "Noto Serif CJK SC", serif';
  ctx.fillText(text, 256, height * 0.53, 488);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  // Local subset of Ma Shan Zheng (OFL). Keep the system typeface
  // if the font is unavailable.
  if (arts && typeof FontFace !== "undefined" && location.protocol.startsWith("http")) {
    brush ??= new FontFace("ArtsInscription", "url(/assets/arts-inscription.ttf)")
      .load()
      .then((face) => {
        document.fonts.add(face);
        return face;
      });
    brush.then(
      () => {
        ctx.clearRect(0, 0, 512, height);
        ctx.font = Math.floor(height * 0.91) + "px ArtsInscription";
        ctx.fillText(text, 256, height * 0.5, 488);
        map.needsUpdate = true;
      },
      () => {},
    );
  }
  return map;
}

const unpainted = new WeakMap<
  T.Material,
  (scale: number, distance: number, photo: boolean) => void
>();

// Only prepaint signs that are in the incoming view. A camera change can
// still promote a distant sign on its first close-up or photograph.
export function prepareSign(mesh: T.Mesh, camera: T.Camera, height: number) {
  if (!(mesh.material instanceof T.MeshBasicMaterial)) return;
  const paint = unpainted.get(mesh.material);
  if (!paint) return;
  mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
  paint(
    (height * camera.projectionMatrix.elements[5]) / 2,
    -mesh.modelViewMatrix.elements[14],
    false,
  );
}

export function disposeSign(material: T.MeshBasicMaterial) {
  if (material.map !== placeholder) material.map?.dispose();
  material.dispose();
}

export function signMaterial(
  text: string,
  w: number,
  h: number,
  bg: string,
  fg: string,
  arts: boolean,
) {
  // Keep the shader variant stable at compile time. A sign outside the
  // view never needs a canvas or a GPU texture.
  const material = new T.MeshBasicMaterial({ map: placeholder, alphaTest: 0.35 });
  function paint(scale: number, distance: number, photo: boolean) {
    const depth = distance - w / 2;
    // Retain at least four texels per pixel in the distance. Promote
    // once when approaching, zooming or taking a full detail photo.
    const full = photo || depth <= 0 || w * scale >= depth * 32;
    if (material.map !== placeholder) {
      if (!full) return;
      material.map!.dispose();
    }
    unpainted.delete(material);
    material.map = lettering(text, h / w, bg, fg, arts && full, full ? 512 : 128);
    if (full) material.onBeforeRender = T.Material.prototype.onBeforeRender;
  }
  unpainted.set(material, paint);
  material.onBeforeRender = (renderer, scene, camera, _, object) =>
    paint(
      (renderer.domElement.height * camera.projectionMatrix.elements[5]) / 2,
      -object.modelViewMatrix.elements[14],
      scene.userData.fullSigns,
    );
  return material;
}
