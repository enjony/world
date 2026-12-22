// node source-code/frontend-web-ux/tests/cold-load.mjs http://127.0.0.1:5336/ 3
// Each sample owns a new Chrome process. Touch emulation measures the host GPU.
import { chromium } from "@playwright/test";
import { coldLoad } from "@libraries/city-runtime/tests/cold-load";

await coldLoad(chromium, {
  city: "changsha",
  port: 5336,
  places: {
    jiangge: "杜甫江阁",
    gallery: "临江长廊",
    pavilion: "六角亭",
    pozi: "坡子街",
    taiping: "太平老街",
    bridge: "橘子洲大桥",
    island: "橘子洲",
  },
  checkDetails({ craft, errors }, landing) {
    if (["jiangge", "pavilion", "gallery", "taiping"].includes(landing)) {
      if (craft !== "ready") errors.push("Street details did not finish loading");
    } else if (craft) errors.push("Unneeded pavilion detail requested");
  },
});
