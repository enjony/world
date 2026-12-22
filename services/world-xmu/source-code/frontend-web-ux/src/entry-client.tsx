import { prepareModules } from "./shared/warm";
import { detectTier } from "./shared/quality";
import { canonicalPath } from "./shared/site";
import { wearsArmor } from "./pages/home/outfits";
import { localSave } from "./pages/home/persistence";
import { warmModels, directView } from "./pages/home/model-transfer";

if (canonicalPath(location.pathname)) {
  const root = document.getElementById("root")!;
  // Use one validated snapshot for both the request and the game. A save
  // from another tab during startup must not trigger a second outfit load.
  const record = localSave();
  warmModels(wearsArmor(record.state?.outfit));
  if (directView()) {
    prepareModules("district", "auto");
    prepareModules("guide", "auto");
    if (new URLSearchParams(location.search).get("place") === "思明鸟瞰")
      prepareModules("bird", "auto");
  }
  if (detectTier() === "high") void import("./pages/home/desktop").catch(() => {});
  void import("./App")
    .then(({ start }) => start(root, record))
    .catch((error) => {
      const refresh = document.createElement("button");
      refresh.type = "button";
      refresh.textContent = "刷新";
      refresh.onclick = () => location.reload();
      (document.getElementById("startup") ?? root).replaceChildren("校园加载失败 ", refresh);
      console.error(error);
    });
} else {
  // Vite's development fallback can serve index.html for unknown routes.
  location.replace("/404.html");
}
