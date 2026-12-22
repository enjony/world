import * as T from "three";

export type Place = "lake" | "beach" | "gate";
export type Point = { x: number; y: number; inside: boolean };
export const moment = {
  pair: {
    title: "并肩",
    reply: "还记得吗？那年咱俩绕湖走了两圈，才敢说想报同一个社团。",
    ending: "再走一次湖边那条路吧。这回不用找借口了。",
  },
  dip: {
    title: "点水",
    reply: "每次我刚拿出相机，它就把头埋下去。你倒是拍到了！",
    ending: "以后遇到好玩的事，我还是会先发给你。",
  },
  tide: {
    title: "贴着浪走",
    reply: "线松了，风筝低得像要碰到海。那天你光脚追出去好远。",
    ending: "下回还来白城。我带风筝，你记得带双拖鞋。",
  },
  sky: {
    title: "借一阵风",
    reply: "我一直以为那只风筝飞不高。原来得舍得把线放出去。",
    ending: "去远一点也好。记得告诉我，那边的海是什么颜色。",
  },
  portrait: {
    title: "正好看向你",
    reply: "家里催我交一张正经毕业照。这张行，比证件照像我。",
    ending: "这张我寄回家。等你来看我，一起补张合照。",
  },
  wave: {
    title: "再见啦",
    reply: "一听你喊我，手就自己举起来了。还以为你已经收了相机。",
    ending: "挥了手才想起来，明早你还要来送我呢。别迟到。",
  },
} as const;
export type Moment = keyof typeof moment;

const clamp = T.MathUtils.clamp;
// Use the actual centred 3:2 print area. A portrait phone sees extra sky
// above the negative, but the print and the scoring area remain identical.
export class Lens {
  private start = new T.Euler(0, 0, 0, "YXZ");
  private halfAngle = 0;
  private yaw = 0;
  private pitch = 0;
  private height = 1;
  private ndc = new T.Vector3();
  zoom = 1;
  constructor(private camera: T.PerspectiveCamera) {}
  set(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number) {
    this.reset();
    this.camera.position.set(x, y, z);
    this.camera.lookAt(tx, ty, tz);
    this.start.setFromQuaternion(this.camera.quaternion, "YXZ");
    this.halfAngle = Math.tan(T.MathUtils.degToRad(fov * 0.5));
  }
  reset() {
    this.yaw = this.pitch = 0;
    this.zoom = 1;
  }
  pan(dx: number, dy: number, printHeight: number) {
    const radians = (2 * this.halfAngle) / (this.zoom * Math.max(printHeight, 1));
    this.yaw = clamp(this.yaw + dx * radians, -0.94, 0.94);
    this.pitch = clamp(this.pitch + dy * radians, -0.62, 0.62);
  }
  fit(viewHeight: number, printHeight: number) {
    this.height = Math.max(1, printHeight) / Math.max(1, viewHeight);
    const c = this.camera;
    const fov = 2 * T.MathUtils.radToDeg(Math.atan(this.halfAngle / (this.height * this.zoom)));
    c.rotation.set(
      clamp(this.start.x + this.pitch, -1.45, 1.45),
      this.start.y + this.yaw,
      0,
      "YXZ",
    );
    if (c.fov !== fov || c.zoom !== 1) {
      c.zoom = 1;
      c.fov = fov;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
  project(position: T.Vector3): Point {
    const p = this.ndc.copy(position).project(this.camera);
    const x = (p.x * this.camera.aspect) / (1.5 * this.height);
    const y = p.y / this.height;
    return { x, y, inside: p.z >= -1 && p.z <= 1 && Math.abs(x) < 0.95 && Math.abs(y) < 0.93 };
  }
}

// The primary points are the near bird's head and back, the kite's
// wingtips, or the graduate's cap and collar. Only recognise action inside
// the photo. If the gesture is cropped, keep the player in the viewfinder.
export function decide(
  place: Place,
  main: [Point, Point],
  extra: Point[],
  state: number,
): Moment | undefined {
  const [a, b] = main;
  if (!a.inside || !b.inside || Math.hypot((a.x - b.x) * 1.5, a.y - b.y) < 0.12) return;
  if (place === "lake") {
    if (state >= 0.76) return "dip";
    if (extra.length === 2 && extra.every((p) => p.inside)) return "pair";
    return;
  }
  if (place === "gate") {
    if (state < 0.5) return "portrait";
    if (extra.length && extra.every((p) => p.inside)) return "wave";
    return;
  }
  return state >= 0.68 ? "sky" : "tide";
}
