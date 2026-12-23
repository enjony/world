import { angleDiff, type Game, distance } from "./game";
import { type TrialRun, type Timecard, maxSeconds } from "./trial-run";

const el = (id: string) => document.getElementById(id)!;
function setText(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

// Guidance is expressed in the current camera, so even after a player
// looks back or reverses, the arrow still points towards the missed gate.
export class TimingBoard {
  private readonly root = document.createElement("section");
  private readonly time: HTMLElement;
  private readonly arrow: HTMLElement;
  private readonly goal: HTMLElement;
  private readonly advice: HTMLElement;
  private readonly splitBoard: HTMLElement;
  private readonly progress: HTMLElement;
  private until = 0;
  private tip = "";
  constructor(private mobile: boolean) {
    this.root.id = "trialHud";
    this.root.hidden = true;
    this.root.innerHTML = `<div class="trialMeter">
      <div><span id="trialProgress"></span><b id="trialChrono"></b></div>
      <div id="trialMarks"></div>
      <div class="trialLine"><svg viewBox="0 0 24 24" id="trialArrow" aria-hidden="true"><path d="M12 2L21 21L12 16L3 21Z"/></svg><span id="trialGoal"></span></div>
    </div><div id="trialSplit" role="status" hidden></div>
    <div id="trialAdvice"></div>`;
    el("hud").append(this.root);
    this.time = el("trialChrono");
    this.arrow = el("trialArrow");
    this.goal = el("trialGoal");
    this.advice = el("trialAdvice");
    this.splitBoard = el("trialSplit");
    this.progress = el("trialProgress");
  }
  start(r: TrialRun, tip: string) {
    this.tip = tip;
    this.until = 0;
    this.splitBoard.hidden = true;
    document.body.dataset.trial = r.course.id;
    this.root.hidden = false;
    el("notice").hidden = true;
    el("trialMarks").innerHTML = r.course.gates.map(() => "<i></i>").join("");
  }
  stop() {
    delete document.body.dataset.trial;
    this.root.hidden = true;
  }
  flash(text: string, warn: boolean, t: number) {
    this.splitBoard.textContent = text;
    this.splitBoard.classList.toggle("warning", warn);
    this.splitBoard.hidden = false;
    this.until = t + 1.18;
  }
  split(run: TrialRun, best?: Timecard) {
    const pos = run.index - 1;
    const delta = best ? run.splits[pos]! - best.splits[pos]! : undefined;
    const text =
      delta === undefined
        ? ""
        : "　" +
          (delta === 0
            ? "追平"
            : (delta > 0 ? "慢 " : "快 ") + (Math.abs(delta) / 1000).toFixed(2) + " 秒");
    this.flash((run.centered ? "正中" : "偏离门心 +0.35") + text, !run.centered, run.elapsed);
    el("trialMarks").children[pos]?.classList.add(run.centered ? "precise" : "passed");
  }
  draw(run: TrialRun, game: Game) {
    setText(this.time, (run.score / 1000).toFixed(2));
    setText(this.progress, `${run.course.label}　${run.index}/${run.course.gates.length}`);
    const target = run.target;
    if (!target) {
      setText(this.goal, "已完赛");
      this.advice.hidden = this.splitBoard.hidden = true;
      this.arrow.style.transform = "";
      el("trialMarks").lastElementChild?.classList.add(run.centered ? "precise" : "passed");
      return;
    }
    if (run.elapsed >= this.until && !this.splitBoard.hidden) this.splitBoard.hidden = true;
    const subject = game.subject;
    const d = distance(target, subject);
    const yaw = angleDiff(Math.atan2(target.x - subject.x, subject.z - target.z), game.view);
    const h = (target.altitude ?? game.height) - game.height;
    const aim = Math.abs(h) > 1 ? `　${h > 0 ? "上升" : "下降"} ${Math.round(Math.abs(h))} m` : "";
    const next = run.parking
      ? "停车区"
      : run.index === run.course.gates.length - 1
        ? "终点"
        : run.course.id === "flight"
          ? "风门"
          : "旗门";
    this.arrow.style.transform = `rotate(${yaw.toFixed(3)}rad)`;
    setText(this.goal, `${next} ${Math.round(d)} m${aim}`);
    let tip = run.elapsed === 0 ? this.tip : "";
    if (run.missed) {
      tip = run.parking
        ? "驶回金色车位，停稳后完赛"
        : game.driving
          ? "漏过旗门，刹车后倒回"
          : "漏过一道门，沿箭头返回";
    } else if (run.parking) {
      const stopping = game.speed ** 2 / 42;
      tip = run.stopped > 0 ? "保持停稳" : d < stopping + 5 ? "刹车，停在金色车位内" : "准备刹车";
    } else if (run.elapsed > maxSeconds - 10)
      tip = "倒计时　" + Math.ceil(maxSeconds - run.elapsed) + " 秒";
    else if (!this.mobile && !tip) tip = "R 重试　·　Esc 暂停";
    this.advice.toggleAttribute("hidden", !tip);
    this.advice.classList.toggle("warning", run.missed || run.parking);
    setText(this.advice, tip);
  }
}
