import { sites } from "../landmark-sites";
import { directory, type Entry, landmarks, parts, topics } from "./catalog";
import { distance } from "../survey";
import type { Journey } from "../journey";
import { icon } from "../icons";
import { act, el } from "../elements";

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, "");
const key = (p: Entry) =>
  normalize([p.name, p.district, p.category, p.alias, p.wing?.id, p.place?.id].join(" "));
const options = (list: HTMLSelectElement, entries: string[]) => {
  for (const name of new Set(entries)) list.add(new Option(name, name));
};
export class Directory {
  private panel = el<HTMLDialogElement>("#directory");
  private search = el<HTMLInputElement>("#search");
  private area = el<HTMLSelectElement>("#area");
  private category = el<HTMLSelectElement>("#category");
  private feature = el<HTMLSelectElement>("#featured");
  readonly topics = el<HTMLSelectElement>("#topics");
  private gates = false;
  private current?: Entry;
  private keys = directory.map(key);
  private matches: Entry[] = [];
  private results = el("#places");
  constructor(
    private journey: Journey,
    private select: (p: Entry) => void,
    chooseTopic: (id: string) => void,
  ) {
    options(
      this.area,
      directory.map((p) => p.district),
    );
    options(
      this.category,
      directory.map((p) => p.category),
    );
    const group = document.createElement("optgroup");
    group.label = "精细建筑 · " + sites.length + " 栋";
    for (const site of sites) {
      group.append(new Option(site.name, "wing-" + site.main.id));
    }
    this.feature.append(group);
    const other = document.createElement("optgroup");
    other.label = "校园地标与楼翼";
    this.feature.append(other);
    for (const p of landmarks) other.append(new Option(p.name, p.place!.id));
    const featured = new Set([...landmarks.map((p) => p.name), ...sites.map((s) => s.main.name)]);
    for (const p of parts) {
      if (featured.has(p.name)) continue;
      featured.add(p.name);
      other.append(new Option(p.name, "wing-" + p.wing!.id));
    }
    for (const t of topics) this.topics.add(new Option(t.name, t.id));
    this.feature.onchange = () => {
      const value = this.feature.value;
      const p =
        landmarks.find((p) => p.place!.id === value) ??
        parts.find((p) => "wing-" + p.wing!.id === value);
      if (p) this.select(p);
    };
    this.topics.onchange = () => chooseTopic(this.topics.value);
    this.panel.onclose = () => {
      visualViewport?.removeEventListener("resize", this.fitKeyboard);
      visualViewport?.removeEventListener("scroll", this.fitKeyboard);
      act("list").setAttribute("aria-expanded", "false");
      act("gates").setAttribute("aria-expanded", "false");
      el("#marks").inert = false;
      el("#marks").removeAttribute("aria-hidden");
    };
    this.panel.onclick = (e) => {
      const rect = this.panel.getBoundingClientRect();
      if (
        e.target === this.panel &&
        (e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom)
      )
        this.close();
    };
    this.search.oninput = this.area.onchange = this.category.onchange = () => this.filter();
    this.search.onkeydown = (e) => {
      if (!e.isComposing && e.key === "Enter" && this.matches[0]) {
        e.preventDefault();
        this.select(this.matches[0]);
      }
    };
    act("resetSearch").onclick = () => {
      this.reset();
      this.filter();
      this.search.focus();
    };
  }
  // iOS can scroll the visual viewport when showing the search keyboard
  // without changing the layout viewport or the size of the WebGL canvas.
  private fitKeyboard = () => {
    const v = window.visualViewport;
    const short = v && innerHeight - v.height > 100;
    this.panel.classList.toggle("keyboard", !!short);
    if (short) {
      this.panel.style.setProperty("--keyboard-center", v.offsetTop + v.height / 2 + "px");
      this.panel.style.setProperty("--available", Math.max(100, v.height - 14) + "px");
    }
  };
  get open() {
    return this.panel.open;
  }
  close() {
    this.panel.close();
  }
  setCurrent(p?: Entry) {
    this.current = p;
    this.feature.value = p?.place?.id ?? (p?.wing ? "wing-" + p.wing.id : "");
    if (this.feature.selectedIndex < 0) this.feature.selectedIndex = 0;
  }
  private reset() {
    this.search.value = this.area.value = this.category.value = "";
  }
  show(gates = false) {
    this.gates = gates;
    this.reset();
    this.area.hidden = this.category.hidden = gates;
    el("#directoryTitle").textContent = gates ? "校门索引" : "实景索引";
    el("#count").textContent = gates
      ? "已建模 1 处"
      : "纪念章 " + this.journey.stamps.size + " / " + landmarks.length;
    this.search.placeholder = gates ? "搜索校门或别名" : "搜索地点、别名或楼翼编号";
    el(".activities").hidden = gates;
    this.filter();
    el("#marks").inert = true;
    el("#marks").setAttribute("aria-hidden", "true");
    act(gates ? "gates" : "list").setAttribute("aria-expanded", "true");
    this.fitKeyboard();
    visualViewport?.addEventListener("resize", this.fitKeyboard);
    visualViewport?.addEventListener("scroll", this.fitKeyboard);
    this.panel.showModal();
    if (!matchMedia("(pointer:coarse)").matches) this.search.focus({ preventScroll: true });
    this.results.scrollTop = 0;
  }
  private filter() {
    const term = normalize(this.search.value);
    this.matches = directory.filter(
      (p, i) =>
        (!this.gates || p.category === "校门") &&
        (!this.area.value || p.district === this.area.value) &&
        (!this.category.value || p.category === this.category.value) &&
        this.keys[i]!.includes(term),
    );
    const total = this.matches.length;
    el("#results").textContent = total ? total + " 项结果" : "未找到地点，试试其他关键词";
    const rows = this.matches.map((p) => {
      const b = document.createElement("button");
      b.setAttribute("aria-label", "查看" + p.name + (p.place ? "" : " " + p.wing!.id));
      b.setAttribute("aria-current", String(this.current === p));
      const badge = document.createElement("b");
      if (p.place && this.journey.stamps.has(p.place.id)) badge.innerHTML = icon("check");
      else badge.textContent = p.place ? String(landmarks.indexOf(p) + 1).padStart(2, "0") : "楼";
      const title = document.createElement("span");
      title.textContent = p.name;
      const info = document.createElement("small");
      info.textContent = p.district + " · " + (p.place ? p.category : p.wing!.id);
      title.append(info);
      const meters = document.createElement("em");
      meters.textContent = Math.round(distance(p, this.journey.eye)) + " m";
      b.append(badge, title, meters);
      b.onclick = () => this.select(p);
      return b;
    });
    this.results.replaceChildren(...rows);
    act("race").querySelector("b")!.textContent = this.journey.best
      ? "最佳 " + this.journey.best.toFixed(2) + " 秒"
      : "开始计时";
  }
}
