import * as T from "three";
import type { Campus } from "./campus";
import { noise } from "./noise";
import { walks } from "./walk-surfaces";

// A single batch per material per building. Keep local metre coordinates
// on the floor so mortar lines follow the façade on a sloping street.
function paving() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    shader.vertexShader =
      "attribute vec3 finish; varying vec3 surface; varying vec2 edge;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      surface = finish;
      edge = uv;
      `,
      );
    shader.fragmentShader =
      "uniform sampler2D grain; varying vec3 surface; varying vec2 edge;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 p = surface.xy;
      bool outdoor = surface.z < .5;
      bool wood = surface.z > 1.5;
      vec2 moduleSize = outdoor ? vec2(.78,.39) : wood ? vec2(1.22,.152) : vec2(.60);
      vec2 q = p/moduleSize;
      if(outdoor || wood) q.x+=.5*mod(floor(q.y),2.);
      vec2 seam = (.5-abs(fract(q)-.5))*moduleSize;
      vec2 aa=max(vec2(.0005),fwidth(p));
      vec2 gap=1.-smoothstep(vec2(.0),aa+vec2(outdoor?.006:.003),seam);
      float joint=max(gap.x,gap.y)*(1.-smoothstep(.015,.12,max(aa.x,aa.y)));
      float tile=texture2D(grain,(floor(q)+.5)/256.).r;
      float fleck=texture2D(grain,p*(wood?vec2(.012,.53):vec2(.49))).r;
      float mottling=texture2D(grain,p*.012).r;
      float wear=texture2D(grain,p*.0035).r;
      float finishLight=.90+.095*tile+.1*wear+(mottling-.5)*.16+(fleck-.5)*(outdoor?.39:.24);
      if(wood) finishLight+=.08*sin(186.*p.y+32.*mottling);
      vec2 wall=min(edge,1.-edge);
      float contact=smoothstep(.0,.085,min(wall.x,wall.y));
      diffuseColor.rgb*=finishLight*(1.-joint*.39)*(.79+.21*contact);
      `,
      );
  };
  return mat;
}

// Single panes in full-depth openings. Keep the transmitted scene visible
// head-on and use the reflected sky direction for the grazing reflection.
function glazing() {
  const mat = new T.MeshPhongMaterial({
    color: "#9bbac0",
    specular: "#c8d9e2",
    shininess: 58,
    opacity: 0.22,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  mat.forceSinglePass = true;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 pane;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\npane = uv;");
    shader.fragmentShader =
      "varying vec2 pane;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye = normalize(vViewPosition);
      float rim = pow(1.-clamp(abs(dot(eye,normal)),.0,1.),4.);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec3 skyColor=mix(vec3(.075,.118,.115),vec3(.59,.768,.95),smoothstep(-.16,.34,ray.y));
      float gasket=1.-smoothstep(.01,.05,min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y)));
      outgoingLight=mix(outgoingLight,skyColor,.27+.44*rim)*(1.-gasket*.45);
      diffuseColor.a+=.48*rim+.16*gasket;
      #include <opaque_fragment>
      `,
      );
  };
  return mat;
}

class Panels {
  positions: number[] = [];
  uv: number[] = [];
  colors: number[] = [];
  finish: number[] = [];
  index: number[] = [];
  add(c: Campus, x: number, y: number, z: number) {
    const at = c.project(x, z);
    this.positions.push(at.x, c.base! + y, at.z);
  }
  quad() {
    const k = this.positions.length / 3 - 4;
    this.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  }
  emit(c: Campus, material: T.Material, name: string) {
    if (!this.index.length) return;
    const g = new T.BufferGeometry();
    const attribute = (a: number[], n = 3) => new T.Float32BufferAttribute(a, n);
    g.setAttribute("position", attribute(this.positions));
    g.setAttribute("uv", attribute(this.uv, 2));
    if (this.colors.length) {
      g.setAttribute("color", attribute(this.colors));
      g.setAttribute("finish", attribute(this.finish));
    }
    g.setIndex(this.index);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.name = name;
    c.scene.add(mesh);
  }
}

export class Finishes {
  private floors = new Panels();
  private panes = new Panels();

  floor(
    c: Campus,
    l: number,
    r: number,
    b: number,
    f: number,
    y: number,
    color: string,
    type: 0 | 1 | 2,
  ) {
    const tint = new T.Color(color);
    for (const [x, z] of [
      [l, f],
      [r, f],
      [r, b],
      [l, b],
    ] as const) {
      this.floors.add(c, x, y + 0.009, z);
      this.floors.colors.push(tint.r, tint.g, tint.b);
      this.floors.finish.push(x, z, type);
    }
    this.floors.quad();
  }
  window(c: Campus, l: number, r: number, z: number, low: number, high: number, spacing = 1.55) {
    const steel = "#435657";
    // A decimal offset can turn exactly three teller bays into
    // 3.0000000000000004 and put a fourth divider across a face.
    const n = Math.max(1, Math.ceil((r - l) / spacing - 1e-7));
    for (let k = 0; k <= n; k++) {
      const x = l + ((r - l) * k) / n;
      c.box(x, (low + high) / 2, z, 0.067, high - low, 0.142, steel);
      if (k === n) break;
      const end = l + ((r - l) * (k + 1)) / n;
      this.panes.add(c, x, low, z);
      this.panes.add(c, end, low, z);
      this.panes.add(c, end, high, z);
      this.panes.add(c, x, high, z);
      this.panes.quad();
    }
    for (const y of [low, high - 0.39, high]) c.box((l + r) / 2, y, z, r - l, 0.065, 0.146, steel);
    walks(c).wall(c, (l + r) / 2, z, r - l, 0.13, c.base! + low, c.base! + high);
  }
  finish(c: Campus, name: string) {
    const cache = c.scene.userData;
    this.floors.emit(c, (cache.tileFinish ??= paving()), name + " · 铺地");
    this.panes.emit(c, (cache.clearFinish ??= glazing()), name + " · 玻璃");
  }
}

export function lettering(
  c: Campus,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  fg = "#fff8e8",
  yaw = 0,
) {
  if (typeof document !== "undefined") c.sign(text, x, y, z, w, h, bg, fg, yaw, text);
}

// Interior joinery should not inherit the exterior wall's automatic brick,
// masonry or window shaders. Keep it instanced alongside the street batches.
export function fitOut(c: Campus, draw: () => void) {
  const previous = c.block;
  let shape: T.BoxGeometry | undefined = c.scene.userData.fittings;
  if (!shape) {
    shape = new T.BoxGeometry();
    const mat = new T.MeshPhongMaterial({ specular: "#433d32", shininess: 19 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.grain = { value: noise };
      shader.vertexShader =
        "varying vec3 roomPoint;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
      roomPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>
      `,
        );
      shader.fragmentShader =
        "varying vec3 roomPoint; uniform sampler2D grain;\n" +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
      #include <color_fragment>
      vec2 pt=vec2(roomPoint.x+roomPoint.z*.64,roomPoint.y+roomPoint.z*.23);
      float oak=smoothstep(.042,.21,diffuseColor.r-diffuseColor.g);
      diffuseColor.rgb*=.972+.056*texture2D(grain,pt*.44).r+
        oak*.21*(texture2D(grain,pt*vec2(.016,.38)).r-.5);
      `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
      #include <emissivemap_fragment>
      float lamp=step(.96,vColor.r)*step(.86,vColor.g)*step(vColor.b,.8);
      totalEmissiveRadiance+=diffuseColor.rgb*(.102+lamp*1.17);
      `,
          );
    };
    shape.userData.finish = mat;
    c.scene.userData.fittings = shape;
  }
  c.block = shape;
  try {
    draw();
  } finally {
    c.block = previous;
  }
}
