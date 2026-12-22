import { Home } from "./pages/home";
import type { localSave } from "./pages/home/persistence";
import { boot } from "./pages/home/main";
import "./styles.css";

export function start(root: HTMLElement, record: ReturnType<typeof localSave>) {
  root.replaceChildren(Home());
  boot(record);
}
