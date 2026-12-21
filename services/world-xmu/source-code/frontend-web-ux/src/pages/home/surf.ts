import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const sea = -0.17,
  jetX = 0.163,
  jetY = 0.075;
const orange = 0xff731e,
  white = 0xf4f8f6,
  blue = 0x12294b,
  rubber = 0x192238;

// A flat standing area blends into the raised bow. The stern is broader to
// carry both drive housings. Each station runs from nose (-Z) to tail (+Z).
function board(parent: T.Group) {
  const parts: T.BufferGeometry[] = [];
  function part(g: T.BufferGeometry, paint: number) {
    const mesh = g.index ? g.toNonIndexed() : g;
    const color = new T.Color(paint);
    const rgb = new Float32Array(mesh.getAttribute("position").count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    mesh.setAttribute("color", new T.BufferAttribute(rgb, 3));
    mesh.deleteAttribute("uv");
    parts.push(mesh);
  }

  function strips(rows: number[][][], paints: readonly number[], reverse: boolean) {
    for (let j = 0; j < paints.length; j++) {
      const points: number[] = [],
        indices: number[] = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]!;
        points.push(...row[j]!, ...row[j + 1]!);
        const a = 2 * i;
        if (i + 1 < rows.length) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      if (reverse) indices.reverse();
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      part(g, paints[j]!);
    }
  }

  // Loft coloured panels along the spine of the fairing and each sponson.
  // Stations store z, lateral offset, height and the two elliptical radii.
  type Station = [number, number, number, number, number];
  function fairing(stations: Station[], palette: number[]) {
    const rows = stations.map(([z, x, y, w, h]) =>
      Array.from({ length: 17 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        return [x + w * Math.cos(a), y + h * Math.sin(a), z];
      }),
    );
    strips(rows, [...palette, ...palette.slice().reverse(), ...Array(8).fill(blue)], true);
  }
  const profile = [
    // Cross-section from the centre of the deck, around the rail to the keel.
    [0, 0, blue],
    [0.047, 0, rubber],
    [0.63, 0, white],
    [0.71, 0, orange],
    [0.91, -0.008, orange],
    [0.99, -0.033, blue],
    [1, -0.057, white],
    [0.96, -0.086, white],
    [0.84, -0.112, blue],
    [0.58, -0.126, blue],
    [0, -0.141, blue],
  ] as const;
  for (const side of [-1, 1]) {
    const n = 52;
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const u = -Math.cos((Math.PI * i) / n);
      const z = 1.02 * u - 0.033;
      const w = 0.397 * Math.sqrt(1 - Math.abs(u) ** (u < 0 ? 3 : 9));
      const rise = 0.105 * Math.max(0, (-z - 0.58) / 0.473) ** 2;
      return profile.map(([x, y]) => [x * w * side, y * Math.min(1, w * 6) + rise, z]);
    });
    strips(
      rows,
      profile.slice(0, -1).map((r) => r[2]),
      side < 0,
    );
    // Siped EVA foot pads and contrasting arrowheads at the nose and tail.
    for (let i = 0; i < 27; i++) {
      const z = -0.54 + 0.046 * i;
      const trim = i === 0 || i === 1 || i === 25 || i === 26;
      part(
        new T.BoxGeometry(0.205, 0.004, 0.037)
          .rotateY(-side * 0.21)
          .translate(side * 0.132, 0.001, z),
        trim ? (i % 2 ? white : orange) : 0x283855,
      );
    }
    part(
      new T.BoxGeometry(0.188, 0.006, 0.025)
        .rotateY(-side * 0.56)
        .translate(side * 0.083, 0.005, -0.669),
      white,
    );

    fairing(
      [
        [-1.21, side * 0.15, 0.16, 0, 0],
        [-0.99, side * 0.295, 0.105, 0.112, 0.115],
        [-0.63, side * 0.38, 0.042, 0.129, 0.191],
        [-0.4, side * 0.415, 0.012, 0.118, 0.18],
        [0.04, side * 0.43, -0.045, 0.115, 0.148],
        [0.46, side * 0.46, -0.047, 0.125, 0.151],
        [0.77, side * 0.476, -0.02, 0.13, 0.168],
        [1, side * 0.49, -0.058, 0.1, 0.122],
        [1.12, side * 0.49, -0.095, 0.073, 0.07],
        [1.122, side * 0.49, -0.095, 0, 0],
      ],
      [0x2152a4, white, orange, blue],
    );
    // Twin pump cowlings and recessed exhausts above the waterline.
    const x = side * jetX;
    function tube(z: number, front: number, back: number, length: number, color: number) {
      part(
        new T.CylinderGeometry(back, front, length, 28).rotateX(Math.PI / 2).translate(x, jetY, z),
        color,
      );
    }
    tube(0.75, 0.051, 0.157, 0.42, blue);
    tube(0.965, 0.16, 0.16, 0.045, orange);
    tube(1.033, 0.151, 0.131, 0.1, 0x153560);
    tube(1.081, 0.112, 0.113, 0.015, 0x050e28);
    // Soft grips, end stops and the switch pods on the steering crossbar.
    const grip = (x: number, w: number, r: number, color: number) =>
      part(
        new T.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate(side * x, 1.035, -0.435),
        color,
      );
    grip(0.268, 0.142, 0.023, rubber);
    grip(0.344, 0.015, 0.029, orange);
    grip(0.18, 0.048, 0.043, orange);
    part(new T.BoxGeometry(0.041, 0.015, 0.026).translate(side * 0.181, 1.078, -0.429), 0x25edff);
  }
  // Bow, raised centre console, smoke-blue windshield and aft engine cover.
  fairing(
    [
      [-1.32, 0, 0.151, 0, 0],
      [-1.19, 0, 0.155, 0.192, 0.112],
      [-0.98, 0, 0.203, 0.325, 0.242],
      [-0.72, 0, 0.239, 0.325, 0.352],
      [-0.53, 0, 0.186, 0.254, 0.271],
      [-0.39, 0, 0.053, 0.171, 0.107],
      [-0.36, 0, 0.022, 0, 0],
    ],
    [0x2152a4, white, orange, 0x17396d],
  );
  fairing(
    [
      [-0.99, 0, 0.337, 0, 0],
      [-0.85, 0, 0.452, 0.235, 0.109],
      [-0.65, 0, 0.605, 0.221, 0.099],
      [-0.606, 0, 0.654, 0.201, 0.068],
      [-0.597, 0, 0.662, 0, 0],
    ],
    [0x346084, 0x33638c, 0x214770, 0x132a51],
  );
  fairing(
    [
      [0.37, 0, 0.01, 0, 0],
      [0.53, 0, 0.049, 0.268, 0.119],
      [0.77, 0, 0.074, 0.33, 0.157],
      [0.978, 0, 0.056, 0.326, 0.15],
      [0.986, 0, 0.055, 0, 0],
    ],
    [blue, 0x2152a4, white, 0x2152a4],
  );
  part(
    new T.CylinderGeometry(0.065, 0.112, 0.604, 14).rotateX(0.29).translate(0, 0.735, -0.529),
    blue,
  );
  part(
    new T.CylinderGeometry(0.021, 0.021, 0.535, 16)
      .rotateZ(Math.PI / 2)
      .translate(0, 1.035, -0.435),
    blue,
  );
  part(new T.BoxGeometry(0.283, 0.111, 0.144).rotateX(-0.25).translate(0, 1.016, -0.473), blue);
  part(new T.BoxGeometry(0.207, 0.011, 0.09).rotateX(-0.25).translate(0, 1.076, -0.489), 0x27ebff);
  // Swept submerged front wing, stabiliser and mast.
  part(new T.BoxGeometry(0.044, 0.56, 0.15).rotateX(-0.17).translate(0, -0.393, 0.32), blue);
  part(new T.SphereGeometry(1, 16, 10).scale(0.052, 0.048, 0.57).translate(0, -0.663, 0.383), blue);
  for (const side of [-1, 1]) {
    part(
      new T.SphereGeometry(1, 18, 10)
        .scale(0.335, 0.022, 0.112)
        .rotateY(-side * 0.22)
        .translate(0.269 * side, -0.67, 0.07),
      blue,
    );
  }
  part(
    new T.SphereGeometry(1, 16, 10).scale(0.28, 0.018, 0.069).translate(0, -0.665, 0.827),
    orange,
  );
  const hull = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 39, specular: 0x454f62 }),
  );
  hull.castShadow = hull.receiveShadow = true;
  parent.add(hull);
  const light = new T.MeshBasicMaterial({ color: 0x39f4ff });
  const rim = mergeGeometries([
    new T.TorusGeometry(0.087, 0.014, 8, 28),
    new T.CircleGeometry(0.065, 26),
  ]);
  for (const side of [-1, 1]) {
    const nozzle = new T.Mesh(rim, light);
    nozzle.position.set(side * jetX, jetY, 1.093);
    parent.add(nozzle);
  }
  return light;
}

function wake(parent: T.Group) {
  const flow = new T.Vector2();
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { flow: { value: flow } },
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=vec2(uv.x-.5,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec2 flow;
      float hash(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 c=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(c),hash(c+vec2(1.,0.)),f.x),
          mix(hash(c+vec2(0.,1.)),hash(c+1.),f.x),f.y);
      }
      void main(){
        float t=vUv.y, x=abs(vUv.x)*4.4;
        vec2 q=vec2(vUv.x*56.,t*24.-flow.x);
        float n=.64*noise(q)+.36*noise(q*2.91);
        float edge=x-.47-t*1.37+(n-.5)*(.15+t*.53);
        float ripple=1.-smoothstep(.051,.21+.31*t,abs(edge));
        float axis=abs(x-.165-t*.64);
        float jet=1.-smoothstep(.03,.126+t*.32,axis);
        float core=1.-smoothstep(.011,.045+t*.071,axis);
        jet*=smoothstep(.035,.11,t)*(1.-smoothstep(.14,.94,t));
        float foam=ripple*smoothstep(.10,.62,n)+jet*(.53+n)+core;
        float fade=smoothstep(0.,.09,t)*(1.-smoothstep(.4,1.,t));
        vec3 col=mix(vec3(.006,.26,1.),vec3(.035,1.,1.),core);
        col=mix(col,vec3(.69,.98,1.),clamp(ripple+n*.32+t*.22,0.,1.));
        gl_FragColor=vec4(col,clamp(foam,0.,1.)*fade*flow.y);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const trail = new T.Mesh(new T.PlaneGeometry(4.4, 1).rotateX(-Math.PI / 2), material);
  parent.add(trail);
  return (power: number, phase: number) => {
    flow.set(phase, power);
    trail.visible = power > 0.02;
    trail.scale.z = 1.9 + power * 5;
    trail.position.set(0, sea + 0.012, 0.51 + trail.scale.z * 0.5);
  };
}

export function surf(person: T.Group) {
  const light = board(person);
  const foam = wake(person);
  const count = 114;
  const spray = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.83, depthWrite: false }),
    count,
  );
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  spray.frustumCulled = false;
  const particle = new T.Object3D();
  person.add(spray);
  const droplets = Array.from({ length: count }, (_, i) => {
    const f = (i * 0.61803399) % 1;
    const jet = i % 3 === 0;
    spray.setColorAt(i, new T.Color(jet ? 0x62f6ff : 0xeaffff));
    return {
      side: i % 2 ? 1 : -1,
      jet,
      offset: f,
      v: 0.9 + ((i * 17) % 31) / 16,
      spread: ((i * 43) % 61) / 61,
    };
  });
  let last = 0,
    phase = 0;
  return (speed: number, t: number) => {
    const v = Math.abs(speed);
    const power = Math.min(1, v / 9);
    const dt = T.MathUtils.clamp(t - last, 0, 0.08);
    last = t;
    phase += dt * (2 + v * 2.8);
    light.color.setRGB(0.04, 0.58 + 0.39 * power, 0.91 + 0.65 * power);
    foam(Math.sqrt(power), phase);
    spray.visible = v > 0.15;
    if (!spray.visible) return;
    // Ballistic droplets cross the waterline at the end of their lifetime.
    for (let i = 0; i < count; i++) {
      const { side, jet, offset, v: launch, spread } = droplets[i]!;
      const vy = launch * (0.34 + 0.66 * power) * (jet ? 0.51 : 1);
      const y = jet ? jetY - sea : 0;
      const age =
        (((t * (1.8 + spread) + offset) % 1) * (vy + Math.sqrt(vy * vy + 19.62 * y))) / 9.81;
      const vx = side * (jet ? 0.3 + 0.35 * spread : 0.58 + spread * 1.88);
      const vz = Math.min(v, 15) * (jet ? 1.24 : 0.68);
      particle.position.set(
        side * (jet ? jetX : 0.532) + vx * age,
        sea + y + age * (vy - 4.905 * age),
        (jet ? 1.098 : 0.18 + offset * 0.67) + vz * age,
      );
      const r = (0.006 + spread * 0.013) * (0.22 + 0.78 * power);
      particle.scale.set(r, r, r * (1 + vz * 0.21));
      particle.rotation.set(-Math.atan2(vy - 9.81 * age, vz), Math.atan2(vx, vz), 0, "YXZ");
      particle.updateMatrix();
      spray.setMatrixAt(i, particle.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  };
}
