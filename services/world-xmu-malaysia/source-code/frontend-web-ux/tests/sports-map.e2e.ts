import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { courts, track } from "../src/districts";
import { azimuth, offset, projection, px, tilt, type Pose } from "../src/survey";

type Mode = "whitebox" | "sandbox";
const zoom = 3.5;

// Look down each court's own axes so the sample spacing is in metres.
// The chart has a small, intentional shear even in a vertical view.
async function inspect(page: Page, mode: Mode, site: Pose) {
  const turn = site.yaw - azimuth,
    elevation = Math.PI / 2 - tilt;
  const [u, v] = projection(turn, elevation).project(site.x, site.z);
  await page.goto(
    `/sky-view?mode=${mode}&turn=${turn}&elevation=${elevation}&zoom=${zoom}&u=${u}&v=${v}&clean=1&prefetch=0`,
  );
  await expect(page.locator("body[data-ready=yes][data-map-ready=yes] #world")).toHaveAttribute(
    "data-model",
    mode,
    { timeout: 30000 },
  );
  const { data, info } = await sharp(await page.screenshot())
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const scale = (px * zoom * info.width) / page.viewportSize()!.width;
  const sample = (x: number, z: number) =>
    data[
      Math.floor(info.height / 2 + z * scale) * info.width + Math.floor(info.width / 2 + x * scale)
    ]!;
  // Compare to both flanks to distinguish a crisp line from a pale patch.
  return (x: number, z: number, dx: number, dz: number) =>
    sample(x, z) - Math.max(sample(x + dx, z + dz), sample(x - dx, z - dz)) > 25;
}

for (const touch of [false, true]) {
  test.describe(touch ? "compact sports map" : "desktop sports map", () => {
    test.use({
      viewport: touch ? { width: 568, height: 320 } : { width: 1200, height: 768 },
      deviceScaleFactor: touch ? 2 : 1,
      hasTouch: touch,
      isMobile: touch,
    });
    for (const mode of ["whitebox", "sandbox"] as const) {
      test(`${mode} resolves the pitch, lanes, basketball and net courts at close range`, async ({
        page,
      }) => {
        const pitch = await inspect(page, mode, track);
        const court = await inspect(page, mode, courts[0]!);
        let centre = 0,
          hoops = 0;
        for (let i = 0; i < 72; i++) {
          const angle = ((i + 0.5) * Math.PI) / 36,
            x = Math.cos(angle),
            z = Math.sin(angle);
          if (court(1.51 * x, 1.51 * z, 0.18 * x, 0.18 * z)) hoops++;
          // The map's longitudinal and transverse stripes cross the
          // small centre circle. Keep the flanks off those crossings.
          if (Math.min(Math.abs(x), Math.abs(z)) < 0.1) continue;
          const sx = x - 0.05 * z,
            sz = z + 0.0045 * x;
          if (pitch(0.1 + 3.14 * sx, -0.1 + 3.14 * sz, 0.45 * sx, 0.45 * sz)) centre++;
        }
        expect.soft(centre, "64 unobstructed pitch samples").toBeGreaterThanOrEqual(62);
        expect.soft(hoops, "72 basketball circle samples").toBeGreaterThanOrEqual(68);

        const sprint = await inspect(page, mode, offset(track, 0, 35.5));
        for (let i = 0; i <= 7; i++) {
          const z = 32.1 + i * 1.01;
          let points = 0;
          for (let x = -12; x <= 12; x++) {
            if (sprint(0.1 + x - 0.05 * z, -0.1 + 0.0045 * x + z - 35.5, 0, 0.366)) points++;
          }
          expect.soft(points, `lane boundary ${i + 1}`).toBeGreaterThanOrEqual(24);
        }
        const net = courts[1]!;
        const sideline = await inspect(page, mode, net);
        for (const ratio of [-0.5, -0.374, 0.374, 0.5]) {
          let points = 0;
          for (let z = -4; z <= 4; z += 0.25)
            if (z && sideline(ratio * net.laneWidth, z, 0.21, 0)) points++;
          expect.soft(points, `sideline ${ratio}`).toBeGreaterThanOrEqual(30);
        }
      });
    }
  });
}
