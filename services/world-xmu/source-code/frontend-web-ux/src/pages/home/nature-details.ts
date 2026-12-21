import * as T from "three";
import { type Campus, ridge } from "./campus";
import { furongLevel } from "./heightmap";
import { terrainHeight } from "./relief";
import { egret, grebe, kite, songbird } from "./nature-birds";
import { natureTrees } from "./nature-trees";
import { detailRange, Form, type XYZ } from "./nature-geometry";

function stone(c: Campus, level: number) {
  const x = -606.35,
    z = -214.52;
  c.place(x, z);
  c.base = level;
  const rock = new Form(c.high);
  rock.sweep(
    "#827a6f",
    [
      [0, -0.07, 0, 0.44, 0.36],
      [0, 0.129, 0, 0.379, 0.297],
      [0, 0.241, 0, 0.2, 0.21],
      [0, 0.241, 0, 0],
    ],
    8,
  );
  c.scene.add(
    rock.mesh("浅滩石", [x, level, z]),
    detailRange(egret(c.high, [x, level + 0.242, z], 0.29), 155),
  );
  c.solid(0, 0, 0.79, 0.64, 0.242);
  for (let i = 0; i < 9; i++) {
    const size = 0.14 + 0.062 * Math.cos(1.1 * i);
    c.add(
      ridge,
      0.38 * Math.cos(1.8 * i),
      -0.04,
      i * 0.143 + 0.29,
      size,
      size * 0.71,
      size * 1.19,
      i % 2 ? "#786e5a" : "#928977",
      i * 0.57,
    );
  }
}

function swimming(c: Campus, at: XYZ, yaw: number, phase: number) {
  const rings: number[] = [],
    triangles: number[] = [];
  const count = c.high ? 44 : 25;
  // Thin broken reflections drift apart behind the slower, round-bodied birds.
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i <= count; i++) {
      const a = (2 * Math.PI * i) / count;
      const radius = 0.113 + j * 0.062 + 0.004 * Math.sin(a * 6 + phase);
      const width = 0.0027 * (1 + 0.91 * Math.sin(a * 7 + phase + j));
      const k = rings.length / 3;
      for (const r of [radius, radius + width])
        rings.push(1.21 * r * Math.cos(a) - j * 0.071, 0.004, r * Math.sin(a));
      if (i < count) triangles.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(rings, 3));
  geo.setIndex(triangles);
  const mat = new T.MeshBasicMaterial({
    color: "#d5eed4",
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const glints = new T.Mesh(geo, mat);
  glints.name = "游水细纹";
  glints.position.set(...at);
  glints.rotation.y = yaw;
  glints.onBeforeRender = () => {
    mat.opacity = 0.39 + 0.16 * Math.cos(performance.now() * 0.0021 + phase);
  };
  const wake = detailRange(glints, 80);
  wake.userData.ground = true;
  c.scene.add(detailRange(grebe(c.high, at, yaw, phase), 85), wake);
}

// Positions are compositions in suitable campus habitats, not nest sites.
// Keep the reservoir and the lake separate and leave the lot exporter untouched.
export function buildNatureDetails(c: Campus, waterLevel = furongLevel + 0.013) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, seed, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  natureTrees(c);
  stone(c, waterLevel);
  swimming(c, [-592.3, waterLevel, -205], -1.28, 0.3);
  swimming(c, [-592.07, waterLevel, -205.43], -1.9, 2.9);
  // Top of the paving by the east-bank chain. Keep the path clear for players.
  c.scene.add(
    detailRange(
      songbird(
        c.high,
        "wagtail",
        [-542.092, terrainHeight(-542.092, -249.611) + 0.107, -249.611],
        1.13,
      ),
      64,
    ),
  );
  const height = terrainHeight(948, 431);
  c.scene.add(
    detailRange(kite(c.high, [948, height + 36, 431], -0.44, 0.23), 365),
    detailRange(kite(c.high, [951.25, height + 38.5, 428.5], 1.44, -0.42), 365),
  );
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.seed = seed;
  c.rooftop = rooftop;
}
