/** @jsxImportSource ../../shared/dom */
import {
  categories,
  messageLimit,
  nameLimit,
  imageLimit,
  nameError,
  reportError,
  sceneLimit,
  type Category,
  type Issue,
  type Report,
} from "../../../../backend-service/issue-types";
import { bindPhotos } from "./feedback-images";
import "./feedback.css";

const board =
  location.hostname === "world-xmu.leikunx.com"
    ? "https://world-issues.leikunx.com/"
    : "/issues.html";
function pin() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.8" />
    </svg>
  );
}
function formBody() {
  return (
    <>
      <div className="feedbackIntro">
        <div className="feedbackSymbol" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2Z" />
            <path d="M8 9h8m-8 4h5" />
          </svg>
        </div>
        <h2>反馈问题</h2>
        <button id="issueClose" type="button" aria-label="关闭反馈">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M6 18 18 6" />
          </svg>
        </button>
      </div>
      <form id="issueForm">
        <fieldset>
          <legend>反馈类型</legend>
          <div id="issueTypes" />
        </fieldset>
        <div className="feedbackLabel">
          <label for="issueMessage">问题或建议</label>
          <span id="issueCount">0 / {messageLimit}</span>
        </div>
        <textarea
          id="issueMessage"
          rows="4"
          maxlength={messageLimit}
          placeholder="例如，从天桥下到沙滩时，走到最后一级台阶会卡住。"
          aria-describedby="issueHelp issueError"
        />
        <div className="feedbackExtra">
          <input id="issueImages" type="file" accept="image/*" multiple hidden />
          <button
            type="button"
            id="issueAdd"
            aria-label="添加图片（选填，最多 6 张）"
            aria-describedby="issueHelp"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M3 17l5-5 4 4 3-3 6 6M18 2v6m-3-3h6" />
              <circle cx="9" cy="8.5" r="1.2" />
            </svg>
            图片
            <span id="issueImageCount" aria-live="polite">
              0 / {imageLimit}
            </span>
          </button>
          <label className="feedbackAuthor">
            署名
            <input
              id="issueName"
              type="text"
              placeholder="昵称（选填）"
              autocomplete="off"
              maxlength={nameLimit}
              aria-describedby="issueHelp issueError"
            />
          </label>
        </div>
        <div id="issuePreviews" hidden />
        <label className="feedbackScene">
          <input id="issueAttach" type="checkbox" checked />
          附上游戏地点
          <span>
            {pin()}
            <b id="issueScene" />
          </span>
        </label>
        <p id="issueHelp">
          反馈将公开
          <span>
            ，图片与署名选填<span>，请遮挡隐私</span>
          </span>
          。
        </p>
        <p id="issueError" role="alert" hidden />
        <div className="feedbackActions">
          <a target="_blank" rel="noopener noreferrer" href={board}>
            查看全部反馈 <span aria-hidden="true">↗</span>
          </a>
          <button type="button" id="issueFold">
            收起键盘
          </button>
          <button type="submit" id="issueSubmit">
            提交反馈
          </button>
        </div>
      </form>
      <div id="issueDone" hidden>
        <div className="feedbackCheck">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5 12 5 5L20 7" />
          </svg>
        </div>
        <h3 id="issueThanks" tabindex="-1">
          反馈已提交
        </h3>
        <p>谢谢你帮助我们改进厦大漫游。</p>
        <div className="feedbackActions">
          <a id="issueView" target="_blank" rel="noopener noreferrer"></a>
          <button id="issueReturn" type="button">
            继续漫游
          </button>
        </div>
      </div>
    </>
  );
}

export function bindFeedback(dialog: HTMLDialogElement) {
  dialog.replaceChildren(formBody());
  const find = <T extends HTMLElement = HTMLElement>(id: string) =>
    dialog.querySelector<T>("#" + id)!;
  const form = find<HTMLFormElement>("issueForm"),
    field = find<HTMLTextAreaElement>("issueMessage"),
    submit = find<HTMLButtonElement>("issueSubmit"),
    author = find<HTMLInputElement>("issueName"),
    attach = find<HTMLInputElement>("issueAttach"),
    error = find("issueError"),
    done = find("issueDone"),
    label = find("issueScene");
  for (const [key, name] of Object.entries(categories)) {
    find("issueTypes").append(
      <label>
        <input type="radio" name="category" value={key} checked={key === "scene"} />
        <span>{name}</span>
      </label>,
    );
  }
  const update = () => {
    error.hidden = true;
    field.removeAttribute("aria-invalid");
    author.removeAttribute("aria-invalid");
    find("issueCount").textContent = field.value.length + " / " + messageLimit;
  };
  const showError = (message: string) => {
    error.textContent = message;
    error.hidden = false;
    error.scrollIntoView({ block: "nearest" });
  };
  const photos = bindPhotos(form, submit, showError);
  // Landscape iOS Safari can leave less than 100 CSS pixels above the keyboard.
  // The layout viewport and dvh still include most of the covered screen.
  const viewport = window.visualViewport;
  const fitEditor = () => {
    const compact =
      viewport &&
      dialog.open &&
      !form.hidden &&
      viewport.scale <= 1.01 &&
      viewport.height < 260 &&
      viewport.width >= 450 &&
      (document.activeElement === field ||
        document.activeElement === author ||
        dialog.hasAttribute("data-typing")) &&
      (innerHeight - viewport.height > 70 || innerHeight < 260);
    if (!compact) {
      dialog.removeAttribute("data-typing");
      dialog.removeAttribute("data-author");
    } else {
      if (document.activeElement === field || document.activeElement === author)
        dialog.toggleAttribute("data-author", document.activeElement === author);
      dialog.dataset.typing = viewport.height < 86 ? "line" : "editor";
      dialog.style.setProperty("--editor-top", viewport.offsetTop + "px");
      dialog.style.setProperty("--editor-height", Math.floor(viewport.height) + "px");
      dialog.scrollTop = 0;
    }
  };
  const stopEditing = () => {
    dialog.scrollTop = 0;
    dialog.removeAttribute("data-typing");
    dialog.removeAttribute("data-author");
    dialog.style.removeProperty("--editor-top");
    dialog.style.removeProperty("--editor-height");
  };
  field.onfocus = author.onfocus = fitEditor;
  find("issueFold").onclick = () => {
    field.blur();
    author.blur();
    stopEditing();
  };
  form.oninput = update;
  find("issueClose").onclick = find("issueReturn").onclick = () => dialog.close();
  // Changing the report changes the submission key. Keep it for an identical
  // retry after a lost acknowledgement, even when the dialog was closed.
  let retry: { key: string; receipt: string } | undefined;
  const scene = () => {
    label.textContent = (document.getElementById("location")?.textContent ?? "")
      .trim()
      .slice(0, sceneLimit);
    attach.parentElement!.hidden = !label.textContent;
  };
  dialog.onclose = () => {
    viewport?.removeEventListener("resize", fitEditor);
    viewport?.removeEventListener("scroll", fitEditor);
    stopEditing();
    // A touch or direct link can open the dialog without first focusing its trigger.
    if (!dialog.open && document.activeElement === document.body)
      document.getElementById("reportIssue")?.focus({ preventScroll: true });
    if (!done.hidden) {
      done.hidden = true;
      form.hidden = false;
      form.reset();
      photos.clear();
      retry = undefined;
      update();
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const report: Report = {
      category: form.querySelector<HTMLInputElement>("input[type=radio]:checked")!
        .value as Category,
      message: field.value.trim(),
      scene: attach.checked ? (label.textContent ?? "") : "",
    };
    if (author.value.trim()) report.name = author.value.trim();
    const invalid = reportError(report);
    if (invalid) {
      const target = invalid === nameError(report.name ?? "") ? author : field;
      target.setAttribute("aria-invalid", "true");
      target.focus();
      showError(invalid);
      return;
    }
    const key = JSON.stringify([report, photos.key]);
    if (retry?.key !== key) retry = { key, receipt: crypto.randomUUID() };
    const fields = find("issueTypes").closest("fieldset")!;
    photos.busy = attach.disabled = field.readOnly = author.readOnly = fields.disabled = true;
    error.hidden = true;
    submit.textContent = "提交中…";
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), photos.count ? 60000 : 12000);
    try {
      const values = { ...report, receipt: retry.receipt };
      const response = await fetch("/api/submit_issue", {
        method: "POST",
        headers: photos.count ? undefined : { "Content-Type": "application/json" },
        body: photos.count ? photos.formData(values) : JSON.stringify(values),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (response.status === 413) {
        showError("图片过大，请减少数量后重试。");
        return;
      }
      if (response.status === 429) {
        showError("提交较频繁，请稍后再试。已为你保留内容。");
        return;
      }
      const json = (await response.json()) as { issue?: Issue; error?: string };
      if (!response.ok) {
        if (response.status === 409) retry = undefined;
        showError(json.error || "暂时无法提交，请稍后重试。");
        return;
      }
      if (!json.issue || !Number.isSafeInteger(json.issue.id) || json.issue.id <= 0)
        throw Error("Missing issue number");
      const link = find<HTMLAnchorElement>("issueView");
      link.href = board + "?issue=" + json.issue.id;
      link.textContent = "查看反馈 #" + json.issue.id + " ↗";
      photos.clear();
      form.hidden = true;
      stopEditing();
      done.hidden = false;
      if (dialog.open) {
        dialog.scrollTop = 0;
        find("issueThanks").focus();
      }
    } catch {
      showError("暂时无法确认提交结果，请检查网络后重试。内容已保留。");
    } finally {
      clearTimeout(timer);
      photos.busy = attach.disabled = field.readOnly = author.readOnly = fields.disabled = false;
      submit.textContent = "提交反馈";
    }
  };
  return () => {
    viewport?.addEventListener("resize", fitEditor);
    viewport?.addEventListener("scroll", fitEditor);
    if (!field.value && !photos.count && !submit.disabled) scene();
    if (!done.hidden) find("issueThanks").focus();
    dialog.scrollTop = 0;
  };
}
