import { gates, type Gate } from "../pages/home/gates";

export type { Gate };
export const gateMeta = (gate: Gate) => [gate.area, ...gate.aliases].join(" · ");
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[\s·-]/g, "")
    .replaceAll("校门", "门");

export function setupGates(choose: (item: Gate) => void) {
  const dialog = document.querySelector<HTMLDialogElement>("#gateDirectory")!;
  const browse = document.querySelector<HTMLButtonElement>("#gateBrowse")!;
  const search = document.querySelector<HTMLInputElement>("#gateSearch")!;
  const results = document.getElementById("gateResults")!;
  const list = document.getElementById("gateList")!;
  const rows = gates.map((gate) => {
    const button = document.createElement("button");
    const subtitle = document.createElement("small");
    subtitle.textContent = gateMeta(gate);
    button.append(gate.name, subtitle);
    button.setAttribute("aria-label", gate.name);
    button.onclick = () => {
      dialog.close();
      choose(gate);
    };
    list.append(button);
    return { gate, button, terms: [gate.id, gate.name, gate.area, ...gate.aliases].map(normalize) };
  });
  function filter() {
    const query = normalize(search.value);
    // 南门 and 大南门 have distinct entrances. Promote an exact alias before
    // substring matches and use the same visual order for Enter.
    const ordered = [...rows].sort(
      (a, b) => Number(b.terms.includes(query)) - Number(a.terms.includes(query)),
    );
    let count = 0;
    for (const { terms, button } of ordered) {
      list.append(button);
      button.hidden = !terms.some((term) => term.includes(query));
      if (!button.hidden) count++;
    }
    results.textContent = count ? "共 " + count + " 处校门" : "未找到校门，请换个名称或片区";
    list.scrollTop = 0;
  }
  search.oninput = filter;
  search.onkeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    list.querySelector<HTMLButtonElement>("button:not([hidden])")?.click();
  };
  browse.disabled = false;
  browse.onclick = () => {
    search.value = "";
    filter();
    dialog.showModal();
    search.focus();
  };
  return {
    dialog,
    mark(active?: Gate) {
      browse.setAttribute("aria-current", String(!!active));
      for (const { gate, button } of rows)
        button.setAttribute("aria-current", String(gate === active));
    },
  };
}
