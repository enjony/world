import "./shared/telemetry";
import { detectTier } from "./shared/quality";
import { canonicalPath } from "./shared/site";
import { warmModels } from "./pages/home/model-transfer";

if (canonicalPath(location.pathname)) {
  const root = document.getElementById("root")!;
  warmModels();
  if (detectTier() === "high") void import("./pages/home/desktop").catch(() => {});
  void import("./App")
    .then(({ start }) => start(root))
    .catch((error) => {
      root.textContent = "校园加载失败，请刷新重试";
      console.error(error);
    });
} else {
  // Vite's development fallback can serve index.html for unknown routes.
  location.replace("/404.html");
}
