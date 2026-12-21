import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Metadata } from "./Metadata";
import { App } from "./App";
import { canonicalPath } from "./shared/site";
import { boot } from "./pages/home/main";

const path = canonicalPath(location.pathname);
const root = createRoot(document.getElementById("root")!);
flushSync(() =>
  root.render(
    <>
      <Metadata path={path} />
      <App path={path} year={new Date().getFullYear()} />
    </>,
  ),
);
if (path) boot();
