import { test, expect, type Page } from "@playwright/test";

test.beforeEach(({ baseURL }) => {
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(new URL(baseURL!).hostname);
});

async function picture(page: Page, width: number, height: number, color: string) {
  const data = await page.evaluate(
    ([width, height, color]: [number, number, string]) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
      ctx.font = "40px sans-serif";
      ctx.fillStyle = "white";
      ctx.fillText("厦大漫游", 20, 70);
      return canvas.toDataURL().split(",")[1]!;
    },
    [width, height, color] as [number, number, string],
  );
  return { name: "personal-file.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") };
}
for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "desktop", () => {
    test.use({
      isMobile: touch,
      hasTouch: touch,
      viewport: touch ? { width: 375, height: 667 } : { width: 1280, height: 780 },
    });
    test("choose multiple images, edit, credit, retry and read the gallery without leaking filenames", async ({
      page,
      context,
    }) => {
      const click = async (selector: string) =>
        touch ? page.locator(selector).tap() : page.locator(selector).click();
      const status: number[] = [];
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (
          r.url().includes("/api/save") ||
          (r.method() === "POST" && r.url().includes("/api/issues"))
        )
          errors.push(r.url());
      });
      await page.route("**/api/submit_issue", async (route) => {
        const req = route.request();
        expect(req.headers()["content-type"]).toContain("multipart/form-data");
        expect(req.postDataBuffer()!.includes("personal-file")).toBe(false);
        const res = await route.fetch();
        status.push(res.status());
        if (status.length === 1) return route.abort();
        await route.fulfill({ response: res });
      });
      await page.goto("/?feedback=1");
      await expect(page.locator("#issueMessage")).toBeVisible();
      await expect(page.locator("#issueHelp")).toContainText("公开");
      await page.locator("#issueMessage").fill("转角处的草坪需要调整");
      const name = "<i>同学</i>" + crypto.randomUUID().slice(0, 6);
      await page.locator("#issueName").fill(name);
      const first = await picture(page, 3000, 1500, "#146589");
      const second = await picture(page, 450, 900, "#408551");
      const third = await picture(page, 120, 120, "#825442");
      const choosing = page.waitForEvent("filechooser");
      await click("#issueAdd");
      const chooser = await choosing;
      expect(chooser.isMultiple()).toBe(true);
      await chooser.setFiles([first, second]);
      const tiles = page.locator("#issuePreviews img");
      await expect(tiles).toHaveCount(2);
      await page.locator("#issueImages").setInputFiles(third);
      await expect(tiles).toHaveCount(3);
      await click("#issuePreviews div:nth-child(2) button:last-child");
      await expect(tiles).toHaveCount(2);
      await click("#issuePreviews div:first-child button:first-child");
      await expect(page.locator(".issueGallery img")).toHaveJSProperty("naturalWidth", 2048);
      await click('.issueGallery button[aria-label="下一张"]');
      await expect(page.locator(".issueGallery img")).toHaveJSProperty("naturalWidth", 120);
      await page.keyboard.press("Escape");
      await expect(page.locator(".issueGallery")).toHaveCount(0);
      await click("#issueClose");
      await click("#reportIssue");
      await expect(tiles).toHaveCount(2);
      await expect(page.locator("#issueName")).toHaveValue(name);
      expect(status).toEqual([]);
      await click("#issueSubmit");
      await expect(page.locator("#issueError")).toContainText("已保留");
      await expect(tiles).toHaveCount(2);
      await click("#issueSubmit");
      await expect(page.locator("#issueDone")).toBeVisible();
      expect(status).toEqual([201, 200]);
      const created = context.waitForEvent("page");
      await click("#issueView");
      const tab = await created;
      await expect(tab.locator("#single .contributor")).toHaveText(name);
      expect(await tab.locator("#single .contributor i").count()).toBe(0);
      await expect(tab.locator("#single .reportPhotos img")).toHaveCount(2);
      const thumb = tab.locator("#single .reportPhotos img").first();
      await expect(thumb).toHaveJSProperty("naturalWidth", 240);
      await thumb.click();
      await expect(tab.locator(".issueGallery img")).toHaveJSProperty("naturalWidth", 2048);
      await tab.locator('button[aria-label="放大图片"]').click();
      await expect(tab.locator(".galleryFrame")).toHaveClass(/zoomed/);
      await tab.keyboard.press("ArrowRight");
      await expect(tab.locator(".issueGallery img")).toHaveJSProperty("naturalWidth", 120);
      await tab.locator('button[aria-label="关闭图片"]').click();
      await expect(tab.locator("#detail")).toBeVisible();
      await tab.locator("#all").click();
      await tab.locator("#search").fill(name);
      await expect(tab.locator("#list article")).toHaveCount(1);
      await expect(tab.locator("#list .contributor")).toHaveText(name);
      await expect(tab.locator("#list .reportPhotos img")).toHaveCount(2);
      expect(await tab.pageErrors()).toEqual([]);
      await tab.close();
      await page.bringToFront();
      await click("#issueReturn");
      await click("#reportIssue");
      await expect(tiles).toHaveCount(0);
      await expect(page.locator("#issueName")).toHaveValue("");
      expect(errors).toEqual([]);
    });
  });
}

test("invalid images leave the draft intact and six valid files can be removed", async ({
  page,
}) => {
  await page.goto("/?feedback=1");
  await page.locator("#issueMessage").fill("图片验证");
  const input = page.locator("#issueImages");
  await input.setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("Not an image"),
  });
  await expect(page.locator("#issueError")).toContainText("无法打开");
  const small = await picture(page, 150, 150, "#21587e");
  await input.setInputFiles(Array(7).fill(small));
  await expect(page.locator("#issueError")).toContainText("最多添加");
  await expect(page.locator("#issueAdd")).toBeDisabled();
  await expect(page.locator("#issuePreviews img")).toHaveCount(6);
  await page.locator("#issuePreviews button:last-child").last().click();
  await expect(page.locator("#issueAdd")).toBeEnabled();
  await expect(page.locator("#issueMessage")).toHaveValue("图片验证");
  await page.locator("#issueName").fill("wrong@invalid.test");
  await page.locator("#issueSubmit").click();
  await expect(page.locator("#issueName")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#issueError")).toContainText("邮箱");
});
