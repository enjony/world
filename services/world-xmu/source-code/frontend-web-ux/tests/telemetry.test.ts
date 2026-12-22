import { expect, test } from "bun:test";
import { runInNewContext } from "node:vm";
import { siteOrigin } from "../src/shared/site";

const source = new Bun.Transpiler({ loader: "ts" }).transformSync(
  (await Bun.file(new URL("../src/shared/telemetry.ts", import.meta.url)).text())
    .replace('import { siteOrigin } from "./site";', "")
    .replace("export function", "function"),
);

function documentScripts(url: string, doNotTrack = "0") {
  const scripts: HTMLScriptElement[] = [];
  const context = {
    siteOrigin,
    location: new URL(url),
    navigator: { doNotTrack },
    document: {
      querySelector: (selector: string) =>
        selector === "script[data-lx-telemetry]" && scripts[0]?.dataset.lxTelemetry,
      createElement: (name: string) => {
        expect(name).toBe("script");
        return { dataset: {} };
      },
      head: { append: (script: HTMLScriptElement) => scripts.push(script) },
    },
  };
  runInNewContext(source, context);
  expect(scripts).toHaveLength(0);
  runInNewContext("startTelemetry();startTelemetry()", context);
  return scripts;
}

test("both public documents load the shared collector once without forwarding view parameters", () => {
  for (const page of [
    "/?place=abc&angle=2#private",
    "/campus?gate=test&topic=arts",
    "/sky-view?mode=sandbox&view=private#local",
  ]) {
    const scripts = documentScripts(siteOrigin + page);
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toMatchObject({
      src: "/_telemetry/client.js",
      async: true,
      fetchPriority: "low",
      referrerPolicy: "no-referrer",
    });
  }
});

test("DNT, local previews, files, the save API and error pages do not load the collector", () => {
  for (const page of ["/", "/sky-view", "/campus"])
    expect(documentScripts(siteOrigin + page, "1")).toHaveLength(0);
  for (const path of [
    "/404.html",
    "/api/save",
    "/assets/view.js",
    "/unknown",
    "/_telemetry/config",
  ]) {
    expect(documentScripts(siteOrigin + path)).toHaveLength(0);
  }
  for (const url of [
    "http://127.0.0.1:5298/",
    "http://world-xmu.leikunx.com/",
    "https://demo.leikunx.com/campus",
  ])
    expect(documentScripts(url)).toHaveLength(0);
});
