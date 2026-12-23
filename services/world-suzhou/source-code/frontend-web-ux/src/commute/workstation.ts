import * as T from "three";
import { desk, seat, lobby, type Office, type OfficeId } from "./offices";
import type { Pose } from "../geography";

const tasks = {
  "ms-25": {
    title: "路线数据校对",
    prompt: "选出从尹山湖到园区的湖底路段",
    choices: ["独墅湖南隧道", "宝带桥"],
    answer: 0,
    color: "#50dbc2",
    note: "入口在尹安路匝道。",
  },
  "ms-26": {
    title: "建筑模型验收",
    prompt: "核对二期南立面的红框位置",
    choices: ["左侧", "右侧"],
    answer: 1,
    color: "#ffae80",
    note: "面向二期入口，红框在右侧。",
  },
  zhongmeng: {
    title: "园区导览更新",
    prompt: "为中盟的入口标注街道",
    choices: ["集贤街一侧", "东安路一侧"],
    answer: 0,
    color: "#82c9ff",
    note: "东安路在尹山湖畔。",
  },
};
const record = (id: OfficeId) => "world-suzhou:desk:v1:" + id;
const finished = new Set<OfficeId>();
export function completed(id: OfficeId) {
  if (finished.has(id)) return true;
  try {
    return localStorage.getItem(record(id)) === "1";
  } catch {
    return false;
  }
}
export function remember(id: OfficeId) {
  finished.add(id);
  try {
    const prior = localStorage.getItem(record(id));
    if (prior !== null) return prior === "1";
    localStorage.setItem(record(id), "1");
    return true;
  } catch {
    return false;
  }
}

// The monitor lives in the same frame as the keyboard and chair. The player
// remains on the last walkable tile while the camera eases onto the seat.
export function workstation(scene: T.Scene, p: Pose, office: Office) {
  const [x, z] = lobby(office, 0, desk - 0.144);
  const [eyeX, eyeZ] = lobby(office, 0, seat - 0.104);
  const screen = document.createElement("canvas");
  screen.width = 1024;
  screen.height = 560;
  const c = screen.getContext("2d")!;
  const map = new T.CanvasTexture(screen);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new T.PlaneGeometry(0.92, 0.501);
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false });
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = office.name + " · 工作台";
  mesh.position.set(x, 1.298, z);
  mesh.rotation.y = -office.angle;
  mesh.visible = true;
  scene.add(mesh);
  const job = tasks[office.id];
  let state: "ready" | "doing" | "retry" | "done" = "ready";
  const draw = (text: string, x: number, y: number, size: number, color: string, weight = 550) => {
    c.fillStyle = color;
    c.font = weight + " " + size + "px -apple-system, 'PingFang SC', sans-serif";
    c.fillText(text, x, y);
  };
  function render() {
    c.fillStyle = "#102532";
    c.fillRect(0, 0, 1024, 560);
    c.fillStyle = "#1c3b4c";
    c.fillRect(0, 0, 1024, 82);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ["#f25629", "#7cb928", "#0cabed", "#ffbc1b"][i]!;
      c.fillRect(42 + (i % 2) * 23, 18 + Math.floor(i / 2) * 23, 20, 20);
    }
    draw(office.name, 109, 56, 37, "#fffff5");
    draw("苏州  /  今日工作", 671, 54, 32, "#bcdae4");
    draw(job.title, 49, 168, 55, job.color, 700);
    if (state === "done") {
      draw("✓   今日任务已完成", 50, 293, 58, "#fdfffa", 650);
      draw("工作记录已更新，可以起身了。", 54, 400, 39, "#c7dfe3");
    } else if (state === "ready") {
      draw("早上好，欢迎来到苏州。", 49, 286, 51, "#fffffa");
      draw("打开任务，核对城市漫游资料。", 50, 381, 40, "#d5ebe9");
    } else {
      draw(job.prompt, 49, 256, 46, "#fffff5");
      for (const [i, text] of job.choices.entries()) {
        c.fillStyle = "#214454";
        c.fillRect(46 + i * 476, 308, 448, 105);
        draw(String(i + 1), 75 + i * 476, 377, 48, job.color, 700);
        draw(text, 133 + i * 476, 377, 41, "#effffb");
      }
      draw(
        state === "retry" ? job.note : "选择一项完成校对",
        49,
        490,
        38,
        state === "retry" ? "#ffd492" : "#bddae0",
      );
    }
    c.fillStyle = job.color;
    c.fillRect(0, 550, state === "done" ? 1024 : state === "ready" ? 192 : 628, 10);
    map.needsUpdate = true;
  }
  render();
  let phase = 0,
    leaving = false;
  const begin = { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch };
  const rotation = Math.atan2(
    Math.sin(office.angle - begin.yaw),
    Math.cos(office.angle - begin.yaw),
  );
  return {
    office,
    job,
    get state() {
      return state;
    },
    get leaving() {
      return leaving;
    },
    get moving() {
      return leaving || phase < 1;
    },
    get ended() {
      return leaving && phase <= 0;
    },
    move(dt: number) {
      phase = T.MathUtils.clamp(phase + (leaving ? -1 : 1) * dt * 1.93, 0, 1);
    },
    sit(camera: T.PerspectiveCamera) {
      const k = phase * phase * (3 - 2 * phase);
      camera.position.set(
        T.MathUtils.lerp(begin.x, eyeX, k),
        T.MathUtils.lerp(1.61, 1.35, k),
        T.MathUtils.lerp(begin.z, eyeZ, k),
      );
      camera.rotation.set(
        T.MathUtils.lerp(begin.pitch, -0.143, k),
        -(begin.yaw + k * rotation),
        0,
        "YXZ",
      );
    },
    start() {
      if (state !== "ready") return;
      state = "doing";
      render();
    },
    choose(n: number) {
      if (state !== "doing" && state !== "retry") return;
      state = n === job.answer ? "done" : "retry";
      render();
      return state === "done";
    },
    leave() {
      leaving = true;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      mat.dispose();
      map.dispose();
    },
  };
}
