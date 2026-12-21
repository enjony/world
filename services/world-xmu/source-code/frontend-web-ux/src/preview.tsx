import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { App } from "./App";
import { canonicalPath } from "./shared/site";
import { boot } from "./pages/home/main";

const path = canonicalPath(location.pathname);
const root = createRoot(document.getElementById("root")!);
flushSync(() => root.render(<App path={path} year={new Date().getFullYear()} />));
if (path) {
  document.title = "厦门大学 · 鹭岛漫游";
  boot();
}
