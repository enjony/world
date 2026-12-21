import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const registration = "闽D·168888";

// Draw the stamped forms directly so the plate stays legible even without CJK fonts.
// Coordinates use a 480 × 140 mm plate, with 96 mm high characters.
const glyphs: Record<string, string> = {
  闽: "M3 3 L9 0 L16 13 L10 16 Z M1 20 H8 V96 H1 Z M18 3 H55 V88 Q55 96 48 96 H40 L38 89 H46 Q48 89 48 86 V10 H18 Z M12 32 H44 V61 H12 Z M18 38 V55 H38 V38 Z",
  D: "M0 0 H21 Q47 0 47 27 V69 Q47 96 21 96 H0 Z M11 11 V85 H21 Q36 85 36 69 V27 Q36 11 21 11 Z",
  "·": "M0 48 A6 6 0 1 1 12 48 A6 6 0 1 1 0 48",
  "1": "M3 16 L21 0 H32 V85 H46 V96 H4 V85 H20 V16 L3 30 Z",
  "6": "M46 23 H35 Q35 11 24 11 Q12 11 12 24 V45 Q17 39 28 39 Q47 39 47 61 V73 Q47 96 24 96 Q1 96 1 73 V24 Q1 0 24 0 Q46 0 46 23 Z M12 62 V73 Q12 85 24 85 Q36 85 36 73 V62 Q36 50 24 50 Q12 50 12 62 Z",
  "8": "M24 0 Q46 0 46 22 V31 Q46 42 38 47 Q47 52 47 64 V73 Q47 96 24 96 Q1 96 1 73 V64 Q1 52 10 47 Q2 42 2 31 V22 Q2 0 24 0 Z M24 11 Q13 11 13 23 V30 Q13 42 24 42 Q35 42 35 30 V23 Q35 11 24 11 Z M24 52 Q12 52 12 64 V73 Q12 85 24 85 Q36 85 36 73 V64 Q36 52 24 52 Z",
};

function plateTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1440;
  canvas.height = 420;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(3, 3);
  const green = ctx.createLinearGradient(0, 0, 0, 140);
  green.addColorStop(0, "#d9ffe1");
  green.addColorStop(0.4, "#a5ffa8");
  green.addColorStop(1, "#20d34e");
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.roundRect(0, 0, 480, 140, 6);
  ctx.fill();
  ctx.strokeStyle = "#102516";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(4, 4, 472, 132, 5);
  ctx.stroke();

  ctx.fillStyle = "#07100b";
  const positions = [15, 77, 131, 149, 202, 255, 308, 361, 414];
  for (const [i, letter] of [...registration].entries()) {
    ctx.save();
    ctx.translate(positions[i]!, 22);
    ctx.fill(new Path2D(glyphs[letter]!), "evenodd");
    // Keep the central stroke continuous where it crosses the inner rectangle.
    if (letter === "闽")
      ctx.fill(
        new Path2D(
          "M25 18 H31 V74 L36 73 L34 67 L40 65 L46 83 L40 85 L38 79 L11 84 L10 77 L25 75 Z",
        ),
      );
    ctx.restore();
  }

  for (const x of [65, 415]) {
    for (const y of [13, 127]) {
      const steel = ctx.createRadialGradient(x - 1, y - 1, 0, x, y, 5);
      steel.addColorStop(0, "#fafdf6");
      steel.addColorStop(0.7, "#828d88");
      steel.addColorStop(1, "#23322c");
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "#36413c";
      ctx.fillRect(x - 2.4, y - 0.65, 4.8, 1.3);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function addEnergyPlates(car: T.Group) {
  const face = new T.InstancedMesh(
    new T.PlaneGeometry(0.525, 0.153),
    new T.MeshBasicMaterial({ map: plateTexture(), alphaTest: 0.5, toneMapped: false }),
    2,
  );
  const mounts = new T.InstancedMesh(
    new RoundedBoxGeometry(0.549, 0.177, 0.023, 1, 0.009).translate(0, 0, -0.013),
    new T.MeshPhongMaterial({ color: 0x131920, specular: 0x45494c, shininess: 34 }),
    2,
  );
  face.name = registration;
  mounts.name = "Plate mounts";
  for (const mesh of [face, mounts]) {
    mesh.setMatrixAt(0, new T.Matrix4().makeRotationY(Math.PI).setPosition(0, 0.313, -2.353));
    mesh.setMatrixAt(1, new T.Matrix4().makeTranslation(0, 0.503, 2.329));
    mesh.instanceMatrix.needsUpdate = true;
    car.add(mesh);
  }
}
