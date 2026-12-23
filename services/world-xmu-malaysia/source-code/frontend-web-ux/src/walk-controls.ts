import css from "./walk-controls.css?inline";
import { button, element, key, panelStyles, svg, type Action } from "./hud";
import { hallTurn, type Explorer } from "./player";
import type { Guide } from "./guide";
import { bearing, nearby, type Place } from "./places";
import { distance, foyer, insideHall } from "./survey";
import type { HallPlan } from "./hall-plan";
import { radar } from "./radar";

const icon = (path: string) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + "</svg>";
const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>';
const mute = icon(speaker + '<path d="m16 10 5 5m0-5-5 5"/>');
const sound = icon(speaker + '<path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>');
const feedback = icon(
  '<path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 7v4m0 3h.01"/>',
);
const pause = icon('<path d="M8.5 5v14m7-14v14" stroke-width="3.6"/>');
const dash = icon('<path d="m4 7 5 5-5 5m7-10 5 5-5 5"/>');

function mount() {
  panelStyles(css);
  element("field").innerHTML = `
 <header class="status">
  <nav class="location" aria-label="地点与进度">
   <button id="mapButton" data-action="map" aria-label="校园地图" title="校园地图 (M)">
    <canvas width="256" height="256" id="radar" aria-hidden="true"></canvas>
    <b aria-hidden="true">N</b>
   </button>
   <div class="place-info">
    <h1 id="location"></h1>
    <div id="location-en" lang="en"></div>
    <div class="progress">
     <button class="album-button" data-action="album" aria-label="明信片相册" title="明信片相册 (P)"><span>明信片</span><b id="counter"></b></button>
     ${button("time", "切换到黄昏", "sun", "time-toggle")}
    </div>
   </div>
  </nav>
  <nav class="session-tools" aria-label="漫游工具">
   <button data-action="feedback" aria-label="反馈问题" title="反馈问题">${feedback}</button>
   <button data-action="audio" aria-pressed="false" aria-label="游戏音效" title="开启游戏音效">${mute}</button>
   ${button("recenter", "视角回正", "aim")}
   <button data-action="pause" aria-label="暂停" title="暂停">${pause}</button>
  </nav>
 </header>
 <div class="sight" aria-hidden="true"></div>
 <button id="open-door" data-action="enter" class="glass" aria-label="打开百姓大楼玻璃门" hidden>
  ${svg("walk")} 打开玻璃门 ${key("R")}
 </button>
 <button id="mission" class="mission" data-action="navigate" aria-label="查看下一个拍摄点">
  <span class="direction" id="arrow">${svg("pointer")}</span>
  <span><span id="mission-title"></span><strong id="objective"></strong></span>
 </button>
 <div class="keyboard" id="keyboard">
  <span>${key("W A S D")} 移动</span><span>${key("Shift")} 加速</span>
  <button data-action="time">${key("T")} 时段</button>
  <span>${key("单击画面")} 锁定鼠标</span>
  <button data-action="map">${key("M")} 地图</button>
  <button data-action="help" aria-label="操作指南">${key("/")} 帮助</button>
 </div>
 <div id="altitude" class="flight" hidden>
  <span id="height"></span>
  <button aria-label="升高" data-lift="1">${svg("up")}${key("空格")}</button>
  <button aria-label="降低" data-lift="-1">${svg("down")}${key("Q")}</button>
 </div>
 <div id="touch">
  <div id="joy" role="group" aria-label="移动摇杆"><span></span></div>
  <div class="travel-actions" role="group" aria-label="移动与拍照">
   ${button("bike", "骑行或下车", "bike", "", key("E") + '<span id="bike-label">骑行</span>')}
   ${button("fly", "起飞或降落", "plane", "", key("F") + '<span id="fly-label">飞行</span>')}
   ${button("camera", "拍照", "camera", "shutter", key("C") + "拍照")}
   <button id="sprint" aria-label="按住冲刺" aria-pressed="false" title="按住冲刺">${dash}冲刺</button>
  </div>
 </div>`;
}

// Web Audio is opened only by the sound button. Short, enveloped notes need
// no recorded samples and leave no source running between actions.
function effects(notify: (message: string) => void) {
  const toggle = document.querySelector<HTMLButtonElement>('[data-action="audio"]')!;
  let ctx: AudioContext | undefined;
  let enabled = false;
  function tone(hz: number, end: number, duration: number, volume: number, delay = 0) {
    if (!enabled || ctx?.state !== "running" || document.hidden) return;
    const wave = ctx.createOscillator(),
      gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    wave.type = "sine";
    wave.frequency.setValueAtTime(hz, start);
    wave.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    wave.connect(gain);
    gain.connect(ctx.destination);
    wave.start(start);
    wave.stop(start + duration);
  }
  function display(on: boolean) {
    enabled = on;
    toggle.setAttribute("aria-pressed", String(on));
    toggle.title = on ? "关闭游戏音效" : "开启游戏音效";
    toggle.innerHTML = on ? sound : mute;
  }
  let switching = false;
  async function change() {
    if (switching) return;
    switching = true;
    try {
      if (enabled) {
        display(false);
        await ctx?.suspend();
        notify("游戏音效已关闭");
      } else {
        ctx ??= new AudioContext();
        await ctx.resume();
        display(true);
        tone(660, 660, 0.15, 0.075);
        tone(990, 990, 0.24, 0.06, 0.075);
        notify("游戏音效已开启");
      }
    } catch {
      display(false);
      notify("浏览器暂时无法播放音效");
    } finally {
      switching = false;
    }
  }
  let step = 0;
  return {
    change,
    action(name: Action) {
      if (name === "camera") {
        tone(440, 80, 0.062, 0.085);
        tone(850, 170, 0.075, 0.064, 0.072);
      } else if (name === "bike") {
        tone(1050, 1030, 0.21, 0.038);
        tone(1400, 1370, 0.25, 0.028, 0.11);
      } else if (name === "fly") tone(220, 700, 0.32, 0.045);
      else if (name === "enter") tone(350, 140, 0.18, 0.042);
      else if (name !== "audio") tone(520, 470, 0.072, 0.028);
    },
    stride(player: Explorer) {
      if (!enabled || player.ride !== "walk" || player.speed < 1 || performance.now() < step)
        return;
      step = performance.now() + Math.max(235, 1360 / player.speed);
      tone(115, 51, 0.102, 0.052);
    },
  };
}

function pauseMenu(contents: HTMLElement) {
  const dusk = document.querySelector(".time-toggle")!.getAttribute("aria-label") === "切换到白天";
  contents.innerHTML = `
  <div class="pause-options">
   ${button("map", "打开校园地图", "map", "", "校园地图")}
   ${button("album", "浏览明信片", "album", "", "明信片相册")}
   ${button("time", dusk ? "切换到白天" : "切换到黄昏", dusk ? "moon" : "sun", "", dusk ? "切换到白天" : "切换到黄昏")}
   ${button("help", "查看操作指南", "help", "", "操作指南")}
  </div>
  <button class="continue" data-action="resume" autofocus>${svg("walk")} 继续漫游</button>`;
}

function feedbackForm(contents: HTMLElement, player: Explorer) {
  contents.innerHTML = `
  <label for="feedback-note">问题描述</label>
  <textarea id="feedback-note" maxlength="800" rows="4" placeholder="请描述刚才遇到的情况" autofocus></textarea>
  <p id="feedback-context"></p>
  <p class="hint" id="feedback-message" role="status">仅生成反馈文本。复制后可自行分享，不会自动发送。</p>
  <textarea id="feedback-copy" aria-label="反馈全文" rows="4" readonly hidden></textarea>
  <button class="continue" id="copy-feedback" disabled>复制反馈</button>`;
  const spot = nearby(player);
  const context =
    "厦门大学马来西亚分校 · " +
    spot.name +
    " · " +
    { walk: "步行", bike: "骑行", fly: "飞行" }[player.ride] +
    " · 校园坐标 (" +
    player.x.toFixed(1) +
    ", " +
    player.z.toFixed(1) +
    ")";
  element("feedback-context").textContent = context;
  const note = element<HTMLTextAreaElement>("feedback-note"),
    copy = element<HTMLButtonElement>("copy-feedback");
  const message = element("feedback-message"),
    fallback = element<HTMLTextAreaElement>("feedback-copy");
  note.oninput = () => {
    copy.disabled = !note.value.trim();
    fallback.hidden = true;
    message.textContent = "预览中显示的校园位置将随描述一同复制。";
  };
  copy.onclick = async () => {
    const text = context + "\n" + note.value.trim();
    try {
      await navigator.clipboard.writeText(text);
      message.textContent = "已复制，可粘贴给维护者。";
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      fallback.select();
      message.textContent = "请手动复制下方反馈文本。";
    }
  };
}

export function walkControls(
  plan: HTMLCanvasElement,
  player: Explorer,
  notify: (s: string) => void,
) {
  mount();
  const minimap = radar(element<HTMLCanvasElement>("radar"), plan);
  const audio = effects(notify);
  return {
    audio,
    panel(page: "pause" | "feedback", contents: HTMLElement) {
      if (page === "pause") pauseMenu(contents);
      else feedbackForm(contents, player);
    },
    recenter(guide: Guide) {
      const here = nearby(player),
        next = guide.path?.next ?? guide.target?.spawn;
      // Keep the same footing. On a photo stop, aim at the model itself.
      const near = distance(player, here.spawn) < 8;
      const hall = player.ride === "walk" && insideHall(player);
      const facing = next ?? (hall ? hallTurn(player) : near ? here.target : undefined);
      const yaw = facing ? bearing(player, facing) : player.yaw;
      const pitch = next || !near || player.ride === "fly" ? 0 : here.spawn.pitch;
      player.look(yaw - player.yaw, pitch - player.pitch);
    },
    update(guide: Guide, closest: Place, target?: Place, plan?: HallPlan) {
      const hall = insideHall(player) && player.ride === "walk";
      const wing = hall && Math.abs(player.x) > foyer.wall;
      const title = element("location");
      const name = wing ? "百姓大楼侧廊" : hall ? "百姓大楼门厅" : closest.name;
      if (title.textContent !== name) title.textContent = name;
      const sub = element("location-en");
      const en = wing ? "A3 · Gallery" : hall ? "A3 · Foyer" : closest.en;
      // The footprint marker is well beyond the glass. The visitor is
      // already inside A3, so show the room without a distance to that pin.
      const metres = hall ? 0 : Math.round(distance(player, closest.marker));
      const value = en + (metres ? " · " + metres + " m" : "");
      if (sub.textContent !== value) sub.textContent = value;
      const floor = hall ? plan : undefined;
      const exit = !guide.target ? floor?.exit(player) : undefined;
      minimap(player, guide, target, floor, exit);
      audio.stride(player);
      return exit;
    },
  };
}
