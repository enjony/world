import assert from "node:assert/strict";

// Resource Timing reports a request only after its response is available.
// Include starts from the browser's monotonic clock so a stalled optional
// transfer cannot slip through the critical-path check.
export async function watchStartup(cdp, tier) {
  await cdp.send("Performance.enable");
  const requests = [];
  cdp.on("Network.requestWillBeSent", ({ request, timestamp }) => {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/assets/")) requests.push({ pathname, timestamp });
  });
  return async (page) => {
    const campus = tier === "campus";
    const mark = campus ? "xmu-campus-interactive" : "xmu-playable";
    const time = await page.evaluate(
      (name) => performance.getEntriesByName(name)[0].startTime,
      mark,
    );
    const { metrics } = await cdp.send("Performance.getMetrics");
    const navigation = metrics.find((item) => item.name === "NavigationStart").value;
    // Account for the browser's rounding of DOMHighResTimeStamp.
    const early = requests
      .filter((r) => (r.timestamp - navigation) * 1000 < time - 0.1)
      .map((r) => r.pathname);
    const parts = early.filter((file) => /\.(bin|glb)$/.test(file));
    assert.equal(new Set(parts).size, parts.length, "Duplicate model request before " + mark);
    const models = parts.map((file) => file.replace(/^\/assets\/(.+)-[a-f0-9]{16}\.bin$/, "$1"));
    assert.deepEqual(
      [...new Set(models)].sort(),
      campus ? ["campus-overview"] : ["egret", "siming-gate"],
      "Initial models before " + mark,
    );
    const optional =
      /\/(?:feedback|issues|issue-types|district-shaders|site-transfer|model-worker|ground|terrain\d+|siming-detail|scenery|building-access|gardens|colleges|east|haibin-residences|kindergarten|danan-kindergarten|jiannan-seating|slope-map|scene-guide|viewpoints|bird-view|aerial-forest|transit|watersports|monuments|luxun|chen-jiageng|moto|surf|flight-kit|images|campus-site|campus-white)-|\/materials\/|\.part$/;
    assert.deepEqual(
      early.filter((file) => optional.test(file)),
      [],
      "Extra download before " + mark,
    );
    assert.ok(!early.some((file) => file.includes("/album-")), "Album loaded before " + mark);
    assert.ok(
      !early.some((file) => file.includes("/walking-route-")),
      "Route loaded before " + mark,
    );
    if (campus)
      assert.ok(
        !early.some((file) =>
          /\/(App|actors|egret|hero|gates|siming-gate|desktop|save|outfits)-/.test(file),
        ),
      );
    else {
      assert.ok(!early.some((file) => /\/(campus|reference-views)-/.test(file)));
      assert.equal(
        early.some((file) => /\/desktop-/.test(file)),
        tier === "desktop",
      );
    }
  };
}
