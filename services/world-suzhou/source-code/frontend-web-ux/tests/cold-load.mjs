// node source-code/frontend-web-ux/tests/cold-load.mjs http://127.0.0.1:5338/ 3
// Each sample owns a new Chrome process. Touch emulation measures the host GPU.
import { chromium } from "@playwright/test";
import { coldLoad } from "@libraries/city-runtime/tests/cold-load";

await coldLoad(chromium, {
  city: "suzhou",
  port: 5338,
  places: {
    canal: "平江路",
    bridge: "众安桥",
    tea: "伏羲琴茶馆",
    lane: "大儒巷",
    garden: "小飞虹",
    hall: "远香堂",
    lotus: "荷风四面亭",
    museum: "苏州博物馆",
  },
  checkDetails({ craft, errors, tea }, landing) {
    if (craft !== "ready") errors.push("Street details did not finish loading");
    if (landing === "tea" && tea !== "ready") errors.push("The teahouse is missing its furniture");
  },
});
