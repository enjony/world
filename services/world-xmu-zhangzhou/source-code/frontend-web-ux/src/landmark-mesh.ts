import * as T from "three";
import type { decodeLandmark } from "./landmark-format";
import { Facet } from "./landmark-facet";
import { skyCode, type Light } from "./daylight";

export type Decoded = Awaited<ReturnType<typeof decodeLandmark>>;

// Preserve the quantized vertex buffers all the way to WebGL. The transform
// restores metres for drawing, shadow maps and CPU ray hits alike.
export function landmarkMesh(data: Decoded, material: T.Material) {
  const { positions, normals, colors, index, x, y, z, step } = data;
  const position = new T.InterleavedBuffer(positions, 4);
  const normal = new T.InterleavedBuffer(normals, 4);
  const color = new T.InterleavedBuffer(colors, 4);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.InterleavedBufferAttribute(position, 3, 0));
  g.setAttribute("normal", new T.InterleavedBufferAttribute(normal, 3, 0, true));
  g.setAttribute("finish", new T.InterleavedBufferAttribute(normal, 1, 3));
  g.setAttribute("color", new T.InterleavedBufferAttribute(color, 3, 0, true));
  g.setAttribute("wing", new T.InterleavedBufferAttribute(color, 1, 3));
  g.setIndex(new T.BufferAttribute(index, 1));
  // A conservative precomputed sphere avoids scanning hundreds of thousands
  // of coordinates on the UI thread at the first visible frame.
  g.boundingSphere = new T.Sphere(new T.Vector3(), 32767 * Math.sqrt(3));
  const mesh = new T.Mesh(g, material);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(step);
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function aerialMaterial() {
  const selected = { value: 0 };
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.selected = selected;
    shader.vertexShader =
      "attribute float wing; uniform float selected;\n" +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        `
      #include <color_vertex>
      vColor.rgb *= vColor.rgb;
      if(wing==selected) vColor.rgb *= vec3(1.055,1.,.975);
    `,
      );
  };
  return { material, selected };
}

export function walkingMaterial(light: Light) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light);
    const varyings =
      "flat varying float kind; varying vec3 positionWorld; varying vec3 faceWorld;\n";
    shader.vertexShader =
      varyings +
      "attribute float finish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      kind=finish;
      vColor.rgb*=vColor.rgb;
      positionWorld=(modelMatrix*vec4(position,1.)).xyz;
      faceWorld=normalize(mat3(modelMatrix)*normal);
    `,
      );
    shader.fragmentShader =
      skyCode +
      varyings +
      `
      uniform sampler2D slate;
      uniform sampler2D tileMap;
      uniform sampler2D facade;
      uniform vec3 facadePlane;
      uniform mat4 facadeMatrix;
      uniform float facadeWeight;
    ` +
      shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
      #include <normal_fragment_maps>
      vec3 N=normalize(faceWorld);
      vec3 a=abs(N);
      vec2 st=a.y>.72?positionWorld.xz:(a.x>a.z?positionWorld.zy:positionWorld.xy);
      float grain=texture2D(slate,st*.43).r-.5;
      float occlusion=mix(.72,1.,smoothstep(0.,.95,positionWorld.y))*mix(.78,1.,smoothstep(-1.,-.1,N.y));
      if(kind==${Facet.Window}.){
        vec3 eye=normalize(cameraPosition-positionWorld);
        vec3 ray=reflect(-eye,N);
        float f=.089+.56*pow(1.-clamp(dot(eye,N),0.,1.),5.);
        vec3 reflected=mix(vec3(.04,.064,.062),skyLight(ray),smoothstep(-.09,.19,ray.y+.013*grain));
        if(facadeWeight>0. && dot(N.xz,facadePlane.xy)>.986){
          vec4 p=facadeMatrix*vec4(positionWorld,1.);
          vec2 uv=p.xy/max(.001,p.w);
          float fade=smoothstep(.0,.026,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
          float plane=1.-smoothstep(.7,2.,abs(dot(positionWorld.xz,facadePlane.xy)+facadePlane.z));
          reflected=mix(reflected,texture2D(facade,uv).rgb,fade*plane*facadeWeight);
        }
        vec2 room=floor(st/vec2(3.6,3.55));
        float lit=step(.68,fract(sin(dot(room,vec2(12.9898,78.233)))*32758.545));
        totalEmissiveRadiance+=reflected*f+vec3(.59,.33,.148)*lit*dusk*.42;
        diffuseColor.rgb*=.48;
        roughnessFactor=.23;
        metalnessFactor=.08;
      }else if(kind==${Facet.Metal}.){
        metalnessFactor=.28;
        roughnessFactor=.35;
      }else if(kind==${Facet.Tile}.){
        diffuseColor.rgb*=.75+.5*texture2D(tileMap,st*.21).r;
        roughnessFactor=.64;
      }else{
        diffuseColor.rgb*=occlusion*(1.+.31*grain);
        roughnessFactor=clamp(.76+.27*grain,.48,.96);
      }
    `,
      );
  };
  return material;
}
