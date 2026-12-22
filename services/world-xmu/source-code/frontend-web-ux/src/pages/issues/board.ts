import { viewImages } from "../../shared/issue-gallery";
import {
  categories,
  statuses,
  type Issue,
  type IssuePage,
} from "../../../../backend-service/issue-types";

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const list = byId("list"),
  placeholder = byId("placeholder"),
  error = byId("boardError");
const search = byId<HTMLInputElement>("search"),
  category = byId<HTMLSelectElement>("category");
const more = byId<HTMLButtonElement>("more"),
  reset = byId<HTMLButtonElement>("reset");
const detail = byId<HTMLDialogElement>("detail"),
  single = byId("single"),
  copy = byId<HTMLButtonElement>("copy");
const filters = new Map<string, HTMLButtonElement>();
const fmt = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Shanghai",
});
let status = "",
  next: number | null = null,
  failedPage = false;
let pending: AbortController | undefined, viewing: AbortController | undefined;

function text(tag: string, content: string, style = "") {
  const node = document.createElement(tag);
  node.className = style;
  node.textContent = content;
  return node;
}

if (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  for (const a of document.querySelectorAll<HTMLAnchorElement>("a[data-write],.brand,.back"))
    a.href = a.hasAttribute("data-write") ? "/?feedback=1" : "/";

for (const [value, label] of Object.entries(categories)) category.add(new Option(label, value));
for (const [key, label] of Object.entries({ "": "全部", ...statuses })) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.status = key;
  button.setAttribute("aria-pressed", String(key === ""));
  button.append(label, text("span", "–"));
  filters.set(key, button);
  byId("filters").append(button);
  button.onclick = () => {
    if (status === key) return;
    status = key;
    void load();
  };
}

function card(issue: Issue, summary: boolean) {
  const item = document.createElement("article");
  const meta = text("div", "", "meta");
  const number = text("span", "#" + issue.id, "number");
  const when = document.createElement("time");
  when.dateTime = new Date(issue.createdAt * 1000).toISOString();
  when.textContent = fmt.format(issue.createdAt * 1000);
  const badge = text("span", statuses[issue.status], "badge " + issue.status);
  meta.append(number, text("span", categories[issue.category], "category"), badge);
  const message = text("p", issue.message, "message");
  message.dir = "auto";
  item.append(meta, message);
  if (issue.imageCount) {
    const photos = text("div", "", "reportPhotos");
    const urls = Array.from(
      { length: issue.imageCount },
      (_, i) => "/api/issues/" + issue.id + "/images/" + (i + 1),
    );
    for (const [i, url] of urls.entries()) {
      const photo = document.createElement("button");
      photo.type = "button";
      photo.setAttribute("aria-label", "查看反馈 #" + issue.id + " 的第 " + (i + 1) + " 张图片");
      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = "图片 " + (i + 1);
      img.src = url + "/thumb";
      photo.append(img);
      photo.onclick = () => viewImages(urls, i);
      photos.append(photo);
    }
    item.append(photos);
  }
  const foot = text("div", "", "itemInfo");
  const credit = text("span", issue.name || "匿名玩家", "contributor");
  credit.dir = "auto";
  foot.append(credit);
  if (issue.scene) foot.append(text("span", issue.scene, "place"));
  foot.append(when);
  if (summary) {
    const a = document.createElement("a");
    a.href = "?issue=" + issue.id;
    a.className = "rowLink";
    a.setAttribute("aria-label", "查看反馈 #" + issue.id);
    a.append("查看详情 ", text("span", "→"));
    a.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      history.pushState({ fromList: true }, "", a.href);
      void readDetail();
    };
    foot.append(a);
  } else if (issue.updatedAt !== issue.createdAt) {
    foot.append(text("span", "更新于 " + fmt.format(issue.updatedAt * 1000)));
  }
  item.append(foot);
  return item;
}

function parameters() {
  const url = new URLSearchParams();
  if (status) url.set("status", status);
  if (category.value) url.set("category", category.value);
  const q = search.value.trim();
  if (q) url.set("q", q);
  return url;
}

async function request(path: string, ctrl: AbortController) {
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const response = await fetch(path, { credentials: "omit", signal: ctrl.signal });
    if (!response.ok) throw Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
let debounce: number | undefined;
async function load(append = false) {
  clearTimeout(debounce);
  pending?.abort();
  const ctrl = (pending = new AbortController());
  const params = parameters();
  if (append && next !== null) params.set("cursor", String(next));
  for (const [k, b] of filters) b.setAttribute("aria-pressed", String(status === k));
  list.setAttribute("aria-busy", "true");
  more.disabled = true;
  error.hidden = true;
  if (!append) {
    more.hidden = true;
    next = null;
    reset.hidden = true;
    list.replaceChildren();
    placeholder.hidden = false;
    byId("emptyTitle").textContent = "正在加载反馈…";
    byId("emptyHint").textContent = "";
  }
  try {
    const result: IssuePage = await request("/api/issues?" + params, ctrl);
    if (pending !== ctrl) return;
    const counts = result.counts;
    const total = counts.open + counts.progress + counts.resolved;
    for (const [k, b] of filters)
      b.querySelector("span")!.textContent = String(k ? counts[k as Issue["status"]] : total);
    const first = list.childElementCount;
    const fragment = document.createDocumentFragment();
    for (const item of result.items) fragment.append(card(item, true));
    list.append(fragment);
    if (append && document.activeElement === more)
      list.children[first]?.querySelector("a")?.focus({ preventScroll: true });
    next = result.nextCursor;
    more.hidden = next === null;
    byId("summary").textContent = "已显示 " + list.childElementCount + " 条反馈";
    placeholder.hidden = !!list.childElementCount;
    if (!placeholder.hidden) {
      const filtered = parameters().size > 0;
      byId("emptyTitle").textContent = filtered ? "没有匹配的反馈" : "还没有公开反馈";
      byId("emptyHint").textContent = filtered
        ? "试试其他关键词或筛选条件。"
        : "在游戏右上角点反馈图标，分享第一个问题或建议。";
      reset.hidden = !filtered;
    }
  } catch {
    if (pending !== ctrl) return;
    placeholder.hidden = more.hidden = true;
    failedPage = append;
    byId("summary").textContent = "";
    error.hidden = false;
  } finally {
    if (pending === ctrl) {
      list.setAttribute("aria-busy", "false");
      more.disabled = false;
    }
  }
}
search.oninput = () => {
  clearTimeout(debounce);
  pending?.abort();
  pending = undefined;
  more.disabled = true;
  debounce = window.setTimeout(() => void load(), 260);
};
search.onkeydown = (e) => {
  if (e.key === "Enter" && !e.isComposing) void load();
};
category.onchange = () => void load();
byId("reload").onclick = () => void load();
byId("retry").onclick = () => void load(failedPage);
more.onclick = () => void load(true);
reset.onclick = () => {
  search.value = status = category.value = "";
  void load();
};

async function readDetail() {
  viewing?.abort();
  const id = new URLSearchParams(location.search).get("issue");
  if (!id) {
    if (detail.open) detail.close();
    return;
  }
  const ctrl = (viewing = new AbortController());
  single.textContent = "正在加载反馈…";
  copy.textContent = "复制链接";
  copy.hidden = true;
  if (!detail.open) detail.showModal();
  try {
    if (!/^[1-9]\d*$/.test(id)) throw Error("404");
    const { issue } = (await request("/api/issues/" + id, ctrl)) as { issue: Issue };
    if (viewing !== ctrl) return;
    single.replaceChildren(card(issue, false));
    copy.hidden = false;
  } catch (err) {
    if (viewing !== ctrl) return;
    single.textContent =
      err instanceof Error && err.message === "404"
        ? "这条反馈不存在或已移除。"
        : "暂时无法加载这条反馈。";
    if (err instanceof Error && err.message !== "404") {
      const retry = document.createElement("button");
      retry.textContent = "重试";
      retry.onclick = () => void readDetail();
      single.append(retry);
    }
  }
}
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    copy.textContent = "已复制";
  } catch {
    copy.textContent = "请复制地址栏链接";
  }
};
function closeDetail() {
  viewing?.abort();
  viewing = undefined;
  if (history.state?.fromList) history.back();
  else {
    history.replaceState(null, "", location.pathname);
    detail.close();
  }
}
byId("close").onclick = closeDetail;
byId("all").onclick = () => {
  search.value = status = category.value = "";
  closeDetail();
  void load();
};
detail.oncancel = (e) => {
  e.preventDefault();
  closeDetail();
};
window.addEventListener("popstate", () => void readDetail());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) void load();
});
void load();
void readDetail();
