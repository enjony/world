import { siteOf, type Site } from "./landmark-sites";
import * as T from "three";
import { monument } from "./monument";
import { smooth } from "./land";
import { gateZ, poolDeck, wings, local } from "./survey";
function texture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const image = new T.CanvasTexture(canvas);
  image.anisotropy = 4;
  image.colorSpace = T.SRGBColorSpace;
  return image;
}
function banners() {
  const cloth = texture(768, 512, (ctx) => {
    ctx.fillStyle = "#e62416";
    ctx.fillRect(0, 0, 768, 512);
    ctx.scale(25.6, 25.6);
    ctx.fillStyle = "#ffde25";
    for (const [x, y, r] of [
      [5, 5, 3],
      [10, 2, 1],
      [12, 4, 1],
      [12, 7, 1],
      [10, 9, 1],
    ] as const) {
      const a = r === 3 ? -Math.PI / 2 : Math.atan2(5 - y, 5 - x);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const s = j % 2 ? 0.382 * r : r;
        ctx.lineTo(
          x + s * Math.cos(a + Math.PI * 0.2 * j),
          y + s * Math.sin(a + Math.PI * 0.2 * j),
        );
      }
      ctx.fill();
    }
  });
  const mesh = new T.PlaneGeometry(3.56, 2.37, 34, 12);
  const flag = new T.Mesh(
    mesh,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      map: cloth,
      roughness: 0.87,
      emissive: 0x410700,
    }),
  );
  flag.position.set(poolDeck.x, 19.91, 71);
  const coords = mesh.getAttribute("position"),
    uv = mesh.getAttribute("uv");
  function update(t: number) {
    for (let i = 0; i < coords.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      const a = 8.3 * u + 0.57 * v - t * 5.14;
      const gust = Math.sin(4 * u - 0.6 * t);
      coords.setXYZ(
        i,
        -0.08 - u * (3.27 + 0.126 * gust),
        -2.37 * (1 - v) - u * (0.37 + 0.12 * gust + 0.146 * Math.sin(a)),
        u * (0.42 * Math.sin(a) + 0.081 * Math.sin(a * 2.15 + 0.67 * v)),
      );
    }
    coords.needsUpdate = true;
    mesh.computeVertexNormals();
  }
  update(0);
  return { flag, update };
}
function boom(side: number) {
  const pivot = new T.Group();
  pivot.position.set(side * 5.31, 1.36, 151.22);
  const beam = new T.BoxGeometry(0.522, 0.159, 0.107);
  const yellow = new T.MeshStandardMaterial({ color: 0xf0ad04, metalness: 0.24 });
  const black = new T.MeshStandardMaterial({ color: 0x27262c, metalness: 0.31 });
  for (let i = 0; i < 10; i++) {
    const segment = new T.Mesh(beam, i % 2 === 0 ? yellow : black);
    segment.position.x = -side * 0.522 * (i + 0.5);
    segment.castShadow = true;
    pivot.add(segment);
  }
  const sign = new T.Mesh(
    new T.CylinderGeometry(0.31, 0.31, 0.052, 32),
    new T.MeshStandardMaterial({ color: 0xda2d13 }),
  );
  sign.rotation.x = Math.PI * 0.5;
  sign.position.set(-side * 3.54, 0, 0);
  const bar = new T.Mesh(
    new T.BoxGeometry(0.48, 0.092, 0.074),
    new T.MeshStandardMaterial({ color: 0xfffafa }),
  );
  bar.position.copy(sign.position);
  pivot.add(sign, bar);
  return pivot;
}

function lettering(label: string, width: number, tint: string) {
  const ink = texture(512, 128, (ctx) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 88px "Kaiti SC", "STKaiti", "Songti SC", serif';
    ctx.fillStyle = tint;
    ctx.fillText(label, 256, 66, 500);
  });
  const panel = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.25),
    new T.MeshStandardMaterial({
      map: ink,
      transparent: true,
      depthWrite: false,
      metalness: 0.23,
      roughness: 0.31,
    }),
  );
  return panel;
}
// The gallery resolves a bronze medallion but not the lettering. Use an
// original open-book motif and retain the metal relief around the rim.
function medallion() {
  const embossed = texture(384, 384, (c) => {
    c.translate(192, 192);
    c.fillStyle = "#503b2b";
    c.beginPath();
    c.arc(0, 0, 191, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#d5b371";
    c.fillStyle = "#e3bf7c";
    for (const [r, w] of [
      [180, 4],
      [167, 2],
      [123, 2],
      [112, 5],
    ] as const) {
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.lineWidth = 5;
    c.lineJoin = "round";
    for (const dir of [-1, 1]) {
      c.save();
      c.scale(dir, 1);
      c.beginPath();
      c.moveTo(0, 52);
      c.quadraticCurveTo(27, 33, 85, 39);
      c.lineTo(85, -43);
      c.quadraticCurveTo(28, -48, 0, -25);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(0, 63);
      c.quadraticCurveTo(39, 46, 94, 51);
      c.lineTo(94, -37);
      c.stroke();
      for (let y = 0; y < 4; y++) {
        c.beginPath();
        c.moveTo(14, 16 * y - 16);
        c.quadraticCurveTo(33, 16 * y - 28, 71, 16 * y - 25);
        c.lineWidth = 2;
        c.stroke();
      }
      c.restore();
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 31px serif";
    for (const [i, char] of [..."厦门大学"].entries()) {
      c.save();
      c.rotate((i - 1.5) * 0.46);
      c.fillText(char, 0, -143);
      c.restore();
    }
    c.font = "bold 22px serif";
    for (const [i, char] of [..."XIAMENUNIVERSITY"].entries()) {
      c.save();
      c.rotate((7.5 - i) * 0.135);
      c.fillText(char, 0, 144);
      c.restore();
    }
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(143 * s, 0, 5, 0, Math.PI * 2);
      c.fill();
    }
  });
  const disk = new T.Mesh(
    new T.CircleGeometry(0.759, 64),
    new T.MeshStandardMaterial({
      map: embossed,
      bumpMap: embossed,
      bumpScale: 0.012,
      metalness: 0.34,
      roughness: 0.53,
    }),
  );
  disk.position.set(0, 10.27, 1.336);
  return disk;
}

function campusSigns() {
  const signs = new T.Group();
  const bronze = lettering("陈 嘉 庚", 1.55, "#e2a555");
  bronze.position.set(0, 2.71, 118.833);
  const library = lettering("图 书 馆", 3.98, "#ffdfa2");
  library.position.set(0, 7.56, 3.986);
  const book = medallion();
  const labels = new Map<Site, T.Mesh[]>();
  signs.add(bronze, library, book);
  const numeral = texture(192, 192, (c) => {
    c.fillStyle = "#faf9ee";
    c.fillRect(0, 0, 192, 192);
    c.fillStyle = "#19202d";
    c.font = "bold 119px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("20", 96, 100);
  });
  const speed = new T.CircleGeometry(0.136, 32),
    limit = new T.MeshStandardMaterial({ map: numeral, roughness: 0.49 });
  for (const s of [-1, 1]) {
    const face = new T.Mesh(speed, limit);
    face.position.set(s * 5.46, 0.917, 152.025);
    signs.add(face);
  }
  // Lettering on the fascias is wayfinding for the reconstruction.
  const named = new Set<string>();
  for (const w of wings) {
    if (
      w.id === "music" ||
      named.has(w.name) ||
      ["library", "court", "rear", "utility", "kiosk", "teaching", "research"].includes(w.kind)
    )
      continue;
    named.add(w.name);
    const p = local(w, 0, w.d * 0.5 + (w.kind === "entry" ? 1.45 : 0.56));
    const sign = lettering(w.name, Math.min(6.7, w.w * 0.61), "#842a1a");
    sign.position.set(p.x, w.kind === "entry" ? 5.5 : w.h - 0.9, p.z);
    sign.rotation.y = w.yaw;
    const site = siteOf.get(wings.indexOf(w) + 1);
    if (site) {
      const group = labels.get(site) ?? [];
      group.push(sign);
      labels.set(site, group);
    }
    signs.add(sign);
  }
  let last: Site | undefined;
  return {
    signs,
    show(site?: Site) {
      if (site === last) return;
      if (last) for (const m of labels.get(last) ?? []) m.visible = true;
      if (site) for (const m of labels.get(site) ?? []) m.visible = false;
      // The close-up portico includes a solid bronze relief. Put the name
      // on its metal lip and suppress the distant kit's flat medallion.
      const fine = site?.id === "library";
      book.visible = !fine;
      library.position.set(0, fine ? 9.72 : 7.56, fine ? 0.47 : 3.986);
      library.scale.setScalar(fine ? 0.84 : 1);
      library.material.color.setHex(fine ? 0x5b361c : 0xffffff);
      last = site;
    },
  };
}
export function ceremony() {
  const left = boom(-1),
    right = boom(1);
  const banner = banners();
  const statue = monument();
  const { signs, show } = campusSigns();
  const root = new T.Group();
  root.add(left, right, banner.flag, statue, signs);
  return {
    root,
    update(eye: T.Vector3, t: number, plan: boolean, site?: Site) {
      show(site);
      const d = plan ? 32 : Math.hypot(eye.x, eye.z - gateZ);
      const lift = 1.51 * smooth((22 - d) / 14);
      left.rotation.z = lift;
      right.rotation.z = -lift;
      banner.flag.visible = !plan && Math.abs(eye.x) < 408;
      if (banner.flag.visible) banner.update(t);
      statue.visible = Math.hypot(eye.x, eye.z - 117.9, eye.y) < 218;
      signs.visible = !plan;
    },
  };
}
