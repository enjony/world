import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
declare const SCULTA_BAY: string;

// Keep the detailed window model and the glass shader out of whitebox,
// distant overviews and saves outside the central campus.
export async function assembleWindows(
  detail: T.Group,
  matrices: T.Matrix4[],
  baySource = SCULTA_BAY,
) {
  const data = Uint8Array.from(atob(baySource), (c) => c.charCodeAt(0));
  const bay = (await new GLTFLoader().parseAsync(data.buffer, "")).scene;
  bay.updateMatrixWorld(true);
  bay.traverse((m: T.Mesh) => {
    if (!m.isMesh) return;
    const glass = m.name === "glass",
      stone = /lintel|sill/.test(m.name);
    const mat = new T.MeshStandardMaterial({
      color: glass ? 0x476571 : stone ? 0xe0d9cd : 0xa5acaa,
      roughness: glass ? 0.18 : 0.72,
      metalness: glass ? 0.22 : 0.04,
    });
    const instances = new T.InstancedMesh(m.geometry, mat, matrices.length);
    matrices.forEach((v, i) => instances.setMatrixAt(i, v.clone().multiply(m.matrixWorld)));
    if (glass) {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec3 worldRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          vec3 reflected=mix(vec3(.04,.085,.05),vec3(.43,.63,.81),smoothstep(-.12,.22,worldRay.y));
          float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
          outgoingLight=mix(outgoingLight,reflected,.23+.5*fresnel);
          #include <opaque_fragment>`,
        );
      };
    }
    instances.receiveShadow = true;
    instances.name = m.name;
    detail.add(instances);
  });
  if (detail.children.length !== 9) throw Error("XA02 window assembly mismatch");
}
