import { Home } from "./pages/home";
import { boot } from "./pages/home/main";
import "./styles.css";

export function start(root: HTMLElement) {
  root.replaceChildren(Home());
  boot();
}
