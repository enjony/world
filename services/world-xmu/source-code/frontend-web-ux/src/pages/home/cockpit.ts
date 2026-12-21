import * as T from "three";
import type { Game } from "./game";

// A physical screen behind the wind deflector. The texture is only redrawn
// when its reading changes and the camera is in the driver's seat.
export function cockpit(bike: T.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 196;
  const ctx = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const face = new T.Mesh(
    new T.PlaneGeometry(0.235, 0.09),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  face.position.set(0, 1.127, -0.557);
  face.rotation.x = -0.514;
  bike.add(face);
  let key = "";
  return (g: Game) => {
    face.visible = g.firstPerson;
    if (!face.visible) return;
    const speed = Math.round(Math.abs(g.speed) * 3.6);
    const mode = g.flying ? "AERO" : "ROAD";
    if (key === mode + speed) return;
    key = mode + speed;
    ctx.clearRect(0, 0, 512, 196);
    map.needsUpdate = true;
    ctx.fillStyle = "#071824";
    ctx.strokeStyle = "#71849a";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 500, 184, 34);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(15, 15, 482, 166, 28);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#5cf8ff";
    ctx.stroke();
    ctx.fillStyle = "#d2f9ff";
    ctx.textAlign = "right";
    ctx.font = "italic 800 114px system-ui";
    ctx.fillText(String(speed), 296, 135);
    ctx.font = "bold 24px system-ui";
    ctx.textAlign = "left";
    ctx.fillText("km/h", 317, 132);
    ctx.fillStyle = "#7deeff";
    ctx.font = "bold 25px system-ui";
    ctx.fillText(mode, 317, 86);
    for (let i = 0; i < 27; i++) {
      ctx.fillStyle =
        i > (speed / (g.flying ? 311 : 141)) * 27 ? "#1b4551" : i > 20 ? "#ff9945" : "#58f1ff";
      ctx.fillRect(43 + i * 16, 154, 12, 10);
    }
  };
}
