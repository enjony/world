import { Home } from "./pages/home";
import type { PageState } from "./shared/site";
export function App({ path }: PageState) {
  return path ? (
    <Home />
  ) : (
    <main>
      <h1>没有找到这条路</h1>
      <a href="/">回到厦门大学</a>
    </main>
  );
}
