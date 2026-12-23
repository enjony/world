// Applied letters on the stone course above A3. The outlines use a 100-unit
// square, Y down. Each piece starts with the outside, followed by its openings.
import * as T from "three";
import { common, type Light } from "./light";
import { canopy, hallBand } from "./survey";

const characters = [
  // 百
  [
    [
      "91,17 67,16 60,17 56,23 47,32 68,30 76,27 85,34 82,40 82,82 78,93 73,96 70,92 70,86 29,90 29,93 25,95 21,91 20,82 20,44 18,31 29,34 39,33 45,22 46,18 20,21 11,20 6,17 5,12 23,13 75,9 85,6 94,11 96,15",
      "67,54 71,56 71,44 70,38 41,40 29,42 29,59 54,55",
      "71,61 30,66 30,82 70,78",
    ],
  ],
  // 姓
  [
    [
      "59,18 60,23 56,32 64,31 64,15 62,5 69,5 75,9 73,23 73,30 78,29 86,26 93,30 94,34 90,36 73,38 73,53 84,50 91,55 89,59 72,61 72,82 82,81 88,79 96,84 97,89 92,90 78,89 45,93 39,91 36,86 63,83 63,61 49,62 46,56 63,54 64,39 50,41 46,46 43,44 48,32 51,15",
    ],
    [
      "15,32 20,11 19,4 27,6 30,10 24,30 30,29 35,26 41,32 39,38 36,53 32,66 31,68 37,72 39,78 37,81 34,82 27,75 23,80 15,87 4,93 2,90 13,80 20,71 10,65 7,61 12,41 9,42 4,40 2,34",
      "15,60 24,64 31,48 32,37 21,39",
    ],
  ],
  // 大
  [
    [
      "18,40 43,37 45,15 43,6 49,5 57,10 54,36 75,34 85,31 94,36 95,40 91,42 62,43 55,44 63,57 71,67 84,78 98,85 97,88 83,91 77,89 67,79 59,67 51,50 47,61 39,74 29,83 16,91 6,94 4,91 18,81 29,71 37,58 41,46 16,49 9,46 6,40",
    ],
  ],
  // 楼
  [
    ["55,18 52,21 48,20 43,9 46,8 55,13"],
    [
      "36,28 35,32 26,35 26,42 32,45 36,50 36,56 32,56 25,49 25,86 22,96 18,95 16,88 17,49 6,69 2,70 2,66 17,37 6,39 2,31 9,31 18,29 18,18 16,4 22,4 26,8 26,26 31,25",
    ],
    [
      "55,40 43,48 39,46 48,38 53,31 45,32 42,26 53,26 63,24 63,14 61,3 67,4 71,7 71,23 84,21 89,19 96,23 96,27 77,29 82,33 98,40 97,43 88,46 82,43 70,30 70,45 68,52 63,51 62,44 62,31",
    ],
    [
      "47,88 60,81 47,78 44,74 46,69 40,70 35,63 49,63 55,51 62,53 64,56 61,61 84,58 91,56 98,61 97,65 83,65 78,75 75,78 87,82 93,88 92,94 87,95 77,87 69,84 55,92 43,95 32,96 32,93",
      "54,72 67,75 70,72 73,66 57,68",
    ],
    ["90,10 79,18 76,17 81,4 88,6"],
  ],
];

export function hallLetters(light: Light, atlas?: CanvasRenderingContext2D) {
  // Reuse the top third of the sign atlas for soft contact on the stone.
  // All subpaths share one penumbra, including the open counters.
  const outline = atlas ? new Path2D() : undefined;
  const { lamp } = canopy;
  const points: number[] = [];
  const face = (a: T.Vector2, b: T.Vector2, c: T.Vector2, h: number, k = h, l = h) =>
    points.push(a.x, a.y, h, b.x, b.y, k, c.x, c.y, l);
  // Face the trim toward the plaza (+Z). The backs run 12 mm into
  // the vertical course. Winding is reversed on the four counter walls.
  const back = -0.012,
    shoulder = 0.074,
    tip = 0.086;
  for (const [i, pieces] of characters.entries()) {
    const centre = (i - 1.5) * hallBand.pitch;
    for (const paths of pieces) {
      const loops = paths.map((path, hole) => {
        const loop = path.split(" ").map((pair) => {
          const [x, y] = pair.split(",").map(Number);
          return new T.Vector2(centre + (x! - 50) * 0.0074, (50 - y!) * 0.0072);
        });
        const clockwise = hole > 0;
        if (T.ShapeUtils.isClockWise(loop) !== clockwise) loop.reverse();
        return loop;
      });
      if (outline) {
        const scale = 256 / hallBand.pitch;
        for (const ring of loops) {
          const p = ring[0]!;
          outline.moveTo(512 + p.x * scale, 128 - p.y * scale);
          for (const q of ring.slice(1)) outline.lineTo(512 + q.x * scale, 128 - q.y * scale);
          outline.closePath();
        }
      }
      const bevel = loops.map((ring) =>
        ring.map((p, j) => {
          const n = ring.length;
          const a = p
            .clone()
            .sub(ring[(j + n - 1) % n]!)
            .normalize();
          const b = ring[(j + 1) % n]!.clone().sub(p).normalize();
          // Offset adjacent edges by 7 mm and intersect to form a mitre.
          const inset = 0.007 / (1 + a.dot(b));
          return p.clone().addScaledVector(new T.Vector2(-a.y - b.y, a.x + b.x), inset);
        }),
      );
      for (const [k, ring] of loops.entries()) {
        const edge = bevel[k]!;
        for (let j = 0; j < ring.length; j++) {
          const next = (j + 1) % ring.length;
          const a = ring[j]!,
            b = ring[next]!,
            c = edge[next]!,
            d = edge[j]!;
          face(a, b, b, back, back, shoulder);
          face(a, b, a, back, shoulder, shoulder);
          face(a, b, c, shoulder, shoulder, tip);
          face(a, c, d, shoulder, tip, tip);
        }
      }
      const top = bevel.flat(),
        base = loops.flat();
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(bevel[0]!, bevel.slice(1)))
        face(top[a!]!, top[b!]!, top[c!]!, tip);
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(loops[0]!, loops.slice(1)))
        face(base[c!]!, base[b!]!, base[a!]!, back);
    }
  }
  if (atlas && outline) {
    atlas.save();
    // Diffuse light reaches the lintel from the open side of the canopy.
    atlas.fillStyle = "black";
    atlas.shadowColor = "rgba(0,0,0,.71)";
    atlas.shadowOffsetX = -5;
    atlas.shadowOffsetY = 10;
    atlas.shadowBlur = 14;
    atlas.fill(outline, "evenodd");
    atlas.shadowColor = "rgba(0,0,0,.5)";
    atlas.shadowOffsetX = atlas.shadowOffsetY = 0;
    atlas.shadowBlur = 5;
    atlas.fill(outline, "evenodd");
    atlas.restore();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  const material = new T.ShaderMaterial({
    uniforms: light.uniforms,
    vertexShader: `
      varying vec3 p,n;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:
      common +
      `
      varying vec3 p,n;
      void main(){
        if(uDepthOnly>.5){gl_FragColor=vec4(1.);return;}
        vec3 metal=vec3(.942,.864,.728);
        float contact=.44+.56*smoothstep(0.,${tip},p.z-${hallBand.face});
        vec3 col=finishLight(metal,p,n,contact,shadow(p,n),.83,0.);
        if(uLayer==0||uLayer==5||uLayer==7){
          // Under the canopy the burnished faces return the cool opening
          // over the plaza. The recessed sides see mostly stone.
          vec3 r=reflect(normalize(p-cameraPosition),n);
          float sky=smoothstep(-.15,.47,r.y);
          float open=smoothstep(.02,.8,r.z);
          float canopy=smoothstep(.27,.75,r.y-.5*max(0.,r.z));
          vec3 bounce=mix(vec3(.194,.139,.079),vec3(.328,.334,.332),sky);
          col+=bounce*metal*contact*(1.-.82*uNight)*(.22+.7*open)*(1.-.48*canopy);
          // Two central downlights above the letters rake the cut edge.
          vec3 lamp=vec3(${lamp.x}-abs(p.x),${lamp.y}-p.y,${lamp.z}-p.z);
          float wash=3.5*max(0.,dot(n,normalize(lamp)))/dot(lamp,lamp);
          vec3 glow=vec3(1.,.60,.29)*metal*contact*wash*uNight;
          col=sqrt(col*col+glow);
        }
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(0, hallBand.y, hallBand.face);
  mesh.name = "A3 inscription";
  return mesh;
}
