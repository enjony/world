import type { Scene } from "three";
import type { Game } from "./game";
import type { Input } from "./hud";
import { courses, lengthOf, startCourse, type Course, type CourseId } from "./trial-courses";
import { TrialRun, clockText, medal, personalBest, recordRun, type Timecard } from "./trial-run";
import { TrialGates } from "./trial-gates";
import { illustration } from "./trial-art";
import { TimingBoard } from "./trial-timing";
import "./trials.css";

const closeButton = '<button id="trialClose" aria-label="关闭挑战面板">×</button>';
const leaveButton = '<button id="trialExit">返回漫游</button>';
const retryButton = '<button id="trialRetry" class="trialGo">再来一次</button>';
const changeButton = '<button id="trialSwitch">换个项目</button>';
const actionKeys: Record<CourseId, [string, string]> = {
  track: ["W 前进 · Shift 冲刺 · A / D 横移", "左摇杆向前 · 按住冲刺"],
  drive: ["W 油门 · A / D 转向 · 空格刹车 · S 倒车", "左手转向或后拉倒车，右手滑动切换踏板"],
  tunnel: ["W 前进 · Shift 氮气 · A / D 横移", "左摇杆向前 · 按住氮气"],
  flight: [
    "W 前进 · A / D 横移 · 空格上升 · Q 下降 · Shift 加速",
    "左手转向，右手滑动切换上升和下降，松手悬停",
  ],
};
function controls(course: Course, mobile: boolean) {
  return actionKeys[course.id][mobile ? 1 : 0];
}
const deltaText = (n: number) =>
  n === 0 ? "追平" : (n < 0 ? "快 " : "慢 ") + clockText(Math.abs(n));

// Only authored copy and validated numbers are rendered in these templates.
// The URL selects an existing course and never becomes part of the markup.
function ticket(c: Course, mobile: boolean) {
  const best = personalBest(c);
  return `<div class="trialFeature">
    ${illustration(c.id)}
    <div><small>${c.label}　${lengthOf(c)} m　·　${c.gates.length} 道门</small>
    <h3>${c.name}</h3><p>${c.intro}</p></div>
    </div>
    <div class="trialTargets">
    <span>金牌 <b>${c.gold.toFixed(2)}</b></span>
    <span>银牌 <b>${c.silver.toFixed(2)}</b></span>
    <span>本机最佳 <b>${best ? clockText(best.time) : "—"}</b></span></div>
    <div class="trialTip">${controls(c, mobile)}</div>
    <p class="trialRules">移动后计时，限时 2 分钟。白线内正中，偏离加 0.35 秒，碰到行人加 2 秒。<br>结束后回到原处，保留漫游进度。</p>`;
}

function splits(run: TrialRun, best?: Timecard) {
  if (!run.index) return "";
  return `<ol class="trialSplits" aria-label="各门累计用时">
    ${run.splits
      .map((value, i) => {
        const d = value - (best?.splits[i] ?? value);
        return `<li><small>第 ${i + 1} 门</small><b>${(value / 1000).toFixed(2)}</b>
        ${best ? `<span class="${d <= 0 ? "quicker" : "slower"}">${d > 0 ? "+" : ""}${(d / 1000).toFixed(2)}</span>` : ""}</li>`;
      })
      .join("")}</ol>`;
}

export class Trials {
  private selected = courses[0]!;
  private resumeTrip?: () => void;
  home?: ReturnType<Game["snapshot"]>;
  private run?: TrialRun;
  private gates?: TrialGates;
  private readonly board: TimingBoard;
  private best?: Timecard;
  private serial = 0;
  private contacts = 0;
  get active() {
    return !!this.run;
  }
  get timing() {
    return !!this.run?.elapsed;
  }

  constructor(
    private readonly panel: HTMLDialogElement,
    private readonly input: Input,
    private readonly scene: Scene,
    private readonly prepare: (id: CourseId) => Promise<void>,
    private readonly cue: (frequencies: number[]) => void,
  ) {
    this.board = new TimingBoard(input.mobile);
    panel.addEventListener("click", (e) => {
      if (!(e.target instanceof Element)) return;
      const button = e.target.closest("button");
      if (!button) return;
      const id = button.dataset.course;
      if (id) {
        this.choose(id);
        this.panel
          .querySelector<HTMLButtonElement>(`[data-course="${this.selected.id}"]`)
          ?.focus({ preventScroll: true });
        return;
      }
      switch (button.id) {
        case "trialStart":
          void this.start();
          break;
        case "trialCancel":
          this.choose();
          break;
        case "trialRetry":
          this.retry();
          break;
        case "trialSwitch":
          this.release();
          this.choose();
          break;
        case "trialResume":
          this.resume();
          break;
        case "trialExit":
          this.leave();
          break;
        case "trialClose":
          this.dismiss();
          break;
      }
    });
    panel.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.dismiss();
    });
  }
  private get game() {
    return this.input.g;
  }
  private show(mode: string, html: string, focus: string) {
    this.input.releaseMouse();
    this.input.clearInput();
    this.panel.dataset.phase = mode;
    this.panel.innerHTML = html;
    if (!this.panel.open) this.panel.showModal();
    this.panel.scrollTop = 0;
    this.panel.querySelector<HTMLButtonElement>(focus)?.focus({ preventScroll: true });
  }
  private dismiss() {
    const phase = this.panel.dataset.phase;
    if (phase === "loading") this.choose();
    else if (phase === "paused") this.resume();
    else this.leave();
  }
  choose(link?: string, failed = false) {
    this.serial++;
    this.selected = courses.find((c) => c.id === link) ?? this.selected;
    const nav = courses
      .map(
        (c) =>
          `<button data-course="${c.id}" aria-pressed="${c === this.selected}">${c.label}</button>`,
      )
      .join("");
    this.show(
      "choose",
      `<div class="trialTitle"><h2>厦园挑战</h2>${closeButton}</div>
      <div class="trialTabs" role="group" aria-label="选择项目">${nav}</div>
      ${ticket(this.selected, this.input.mobile)}
      <div class="trialActions">
        ${failed ? '<span role="alert">赛道载入失败，请联网重试或刷新页面。</span>' : "<span>成绩仅存于此浏览器</span>"}
        <button class="trialGo" id="trialStart">${failed ? "重新载入" : "开始挑战"} →</button>
      </div>`,
      "#trialStart",
    );
  }
  private async start() {
    const generation = ++this.serial;
    const c = this.selected;
    this.show(
      "loading",
      `<div class="trialTitle"><h2>${c.name}</h2></div>
      <div class="trialActions"><span role="status">正在准备路线和装备…</span><button id="trialCancel">取消</button></div>`,
      "#trialCancel",
    );
    try {
      await this.prepare(c.id);
      if (this.serial !== generation || !this.panel.open) return;
      this.home = this.game.snapshot();
      this.resumeTrip = this.game.suspendTrip();
      this.launch();
    } catch (error) {
      if (this.serial !== generation) return;
      console.warn(error);
      this.release();
      this.choose(undefined, true);
    }
  }
  private launch() {
    const c = this.selected;
    if (!startCourse(this.game, c)) {
      this.release();
      this.choose(undefined, true);
      return;
    }
    this.gates?.dispose();
    this.gates = new TrialGates(this.scene, this.game, c);
    this.best = personalBest(c);
    this.run = new TrialRun(c);
    this.contacts = this.game.crowd?.contacts ?? 0;
    this.input.menu.close();
    this.input.mapTime = -1;
    this.input.lastMode = "";
    this.board.start(this.run, controls(c, this.input.mobile));
    this.cue([523, 784]);
    this.resume();
  }
  private resume() {
    this.input.releaseMouse();
    this.input.clearInput();
    this.panel.close();
    this.panel.dataset.phase = "playing";
  }
  retry() {
    if (this.active) this.launch();
  }
  pause() {
    const r = this.run;
    if (!r || this.panel.open) return;
    this.show(
      "paused",
      `<div class="trialTitle"><h2>${this.selected.name} · 已暂停</h2>${closeButton}</div>
    <div class="trialClock"><b>${clockText(r.score)}</b>已过 ${r.index} / ${this.selected.gates.length} 道门</div>
    <p>${this.selected.advice}</p><div class="trialTip">${controls(this.selected, this.input.mobile)}</div>
    <div class="trialActions">${leaveButton}<button id="trialRetry">重新开始</button><button id="trialResume" class="trialGo">继续挑战</button></div>`,
      "#trialResume",
    );
  }
  private finish(r: TrialRun, reason?: string) {
    const c = r.course;
    const result = r.result();
    const stored = result ? recordRun(c, result) : undefined;
    const title = reason ?? (result ? medal(c, result.time) : "时间到");
    const compare = this.best && result ? "比原纪录" + deltaText(result.time - this.best.time) : "";
    const status =
      stored === "unavailable"
        ? "本机无法保存，成绩仅本次可见"
        : stored === "record"
          ? this.best
            ? "新纪录"
            : "首次完赛"
          : stored === "kept"
            ? "已保留最佳成绩"
            : `已通过 ${r.index} / ${c.gates.length} 道门`;
    const suggestion =
      !result || r.contacts > 0
        ? c.advice
        : r.centers < r.index
          ? `偏离门心累计罚时  ${clockText(r.penalty)}。`
          : r.score > c.gold * 1000
            ? `全程正中，再快 ${clockText(r.score - c.gold * 1000)}就是金牌。`
            : "全程正中，零碰撞。试试下一个项目！";
    this.cue(result ? [523, 659, 784, 1047] : [392, 294]);
    this.show(
      "result",
      `<div class="trialTitle"><h2>${c.name}</h2>${closeButton}</div>
      <div class="trialResult">
        <div><strong>${title}</strong><b id="trialTime">${clockText(r.score)}</b></div>
        <div><b id="trialRecord">${status}</b><span>${compare}</span></div>
      </div>
      <p class="trialBreakdown">用时 ${clockText(Math.round(r.elapsed * 100) * 10)}　·　正中 ${r.centers} / ${r.index}　·　碰撞 ${r.contacts} 次　·　罚时 +${clockText(r.penalty)}</p>
      ${splits(r, this.best)}
      <p class="trialTip">${suggestion}</p>
      <div class="trialActions">${leaveButton}${changeButton}${retryButton}</div>`,
      "#trialRetry",
    );
  }
  step(dt: number) {
    const r = this.run;
    if (!r) return false;
    const g = this.game;
    const old = r.index,
      before = r.missed;
    const count = g.crowd?.contacts ?? 0;
    const bumps = count - this.contacts;
    this.contacts = count;
    if (g.falling || g.boating || (r.course.id === "tunnel" && !g.biking)) {
      this.finish(r, "已离开路线");
      return true;
    }
    r.step(dt, g.subject, g.height, g.speed, bumps);
    if (r.finished || r.expired) {
      this.finish(r);
      return true;
    }
    if (old !== r.index) {
      this.board.split(r, this.best);
      this.cue(r.centered ? [659, 988] : [523]);
    } else if (before !== r.missed && r.missed) this.cue([330, 220]);
    if (bumps > 0) {
      this.board.flash("注意行人　+2.00 秒", true, r.elapsed);
      this.cue([155, 110]);
    }
    return false;
  }
  draw(t: number) {
    if (!this.run) return;
    this.gates?.draw(this.run, t);
    this.board.draw(this.run, this.game);
  }
  private release() {
    this.serial++;
    this.gates?.dispose();
    this.gates = undefined;
    this.run = undefined;
    if (!this.resumeTrip) return;
    this.resumeTrip();
    this.resumeTrip = undefined;
    this.home = undefined;
    this.board.stop();
    this.input.lastMode = "";
    this.input.mapTime = -1;
    this.input.refresh(performance.now() / 1000);
  }
  private leave() {
    this.release();
    this.input.clearInput();
    this.panel.close();
  }
}
