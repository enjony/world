import { noise } from "./noise";
import { daylight, surroundings } from "./daylight";
import * as T from "three";
import type { Game } from "./game";

export function contact(root: T.Group, width: number, length: number) {
  const map = document.createElement("canvas");
  map.width = map.height = 96;
  const ctx = map.getContext("2d")!;
  const g = ctx.createRadialGradient(48, 48, 3, 48, 48, 48);
  g.addColorStop(0, "#131526db");
  g.addColorStop(0.52, "#14112883");
  g.addColorStop(1, "#10162b00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, length),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(map),
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.047;
  root.add(mesh);
}

export function decal(
  root: T.Group,
  word: string,
  y: number,
  z: number,
  w: number,
  h: number,
  background: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 384, 112);
  ctx.fillStyle = "#fff7d8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 78px sans-serif";
  ctx.fillText(word, 192, 61, 363);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
  mesh.position.set(0, y, z);
  root.add(mesh);
}
export function enamel(mat: T.MeshPhongMaterial, glass: boolean) {
  mat.shininess = 90;
  mat.specular.setHex(0xe7efee);
  mat.customProgramCacheKey = () => (glass ? "glass" : "paint");
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, daylight);
    shader.fragmentShader =
      surroundings +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
 vec3 sky=skyColor(reflected,vec3(.26,.44,.68));
 vec3 env=mix(vec3(.036,.046,.05),sky,smoothstep(.03,.36,reflected.y));
 outgoingLight+=env*(${glass ? ".315" : ".071"}+.51*rim);
 outgoingLight+=vec3(1.,.94,.8)*pow(max(0.,dot(reflected,normalize(vec3(14.,43.,49.)))),180.)*.67;
 #include <opaque_fragment>
 gl_FragColor.a=${glass ? ".61" : ".84"};
 `,
      );
  };
}

export function drifting(scene: T.Scene) {
  const petal = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xff996b, side: T.DoubleSide }),
    132,
  );
  const node = new T.Object3D();
  petal.frustumCulled = false;
  scene.add(petal);
  return (t: number, g: Game) => {
    const dx = g.subject.x + 745;
    petal.visible = Math.abs(dx) < 38;
    if (!petal.visible) return;
    for (let i = 0; i < petal.count; i++) {
      const phase = (i * 0.437 + t * 0.104) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (11 - phase * 9) + Math.sin(t * 1.5 + i) * 1.7;
      node.position.set(
        x - 745,
        Math.max(0.05, 6.3 - phase * 7.23),
        [-501, -510, -520][i % 3]! + Math.sin(17 * i) * 4 + Math.cos(t * 0.72 + i) * 1.78,
      );
      node.scale.set(0.058, 0.012, 0.034);
      node.rotation.set(
        phase > 0.86 ? 0 : t * 2 + i,
        t + i,
        phase > 0.86 ? 0 : Math.sin(4 * t + i),
      );
      node.updateMatrix();
      petal.setMatrixAt(i, node.matrix);
    }
    petal.instanceMatrix.needsUpdate = true;
  };
}

export function cotton(mat: T.MeshPhongMaterial) {
  mat.specular.setHex(0x060607);
  mat.shininess = 4;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.fabric = { value: noise };
    shader.vertexShader =
      "varying vec3 weave;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     weave=position;
   `,
      );
    shader.fragmentShader =
      "uniform sampler2D fabric;varying vec3 weave;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec2 cut=weave.xy+weave.z*vec2(.51,.31);
    float fiber=texture2D(fabric,cut*1.37).r;
    float shape=texture2D(fabric,cut*.063).r;
    float bands=sin(cut.y*164.+cut.x*32.+shape*4.);
    diffuseColor.rgb*=.61+.36*fiber+.34*shape+.056*bands;
   `,
      );
  };
}
