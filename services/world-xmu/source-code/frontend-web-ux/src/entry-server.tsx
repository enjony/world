import { renderToStaticMarkup } from "react-dom/server";
import { App } from "./App";
import { Metadata } from "./Metadata";
import type { PageState } from "./shared/site";
export { site, canonicalPath } from "./shared/site";

// Only HTML reaches the browser. The game loop owns the live controls.
export function render(state: PageState) {
  return {
    head: renderToStaticMarkup(<Metadata path={state.path} />),
    html: renderToStaticMarkup(<App {...state} />),
    state,
  };
}
export function renderDocument(template: string, page: ReturnType<typeof render>) {
  const json = JSON.stringify(page.state).replaceAll("<", "\\u003c");
  return template
    .replace("<!--app-head-->", () => page.head)
    .replace("<!--app-html-->", () => page.html)
    .replace(
      "<!--app-state-->",
      () => '<script id="page-state" type="application/json">' + json + "</script>",
    );
}
