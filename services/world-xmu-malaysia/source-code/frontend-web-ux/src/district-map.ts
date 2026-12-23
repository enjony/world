import type { Atlas } from "./atlas";
import type { Region } from "./sepang-plan";
import { support } from "./landform";
import { projection } from "./survey";

// Follow the same surveyed ground as the pins. The second south block
// includes courtyards and the station district spans two separate lots.
export function districtMap(root: HTMLElement, atlas: Atlas) {
  const ns = "http://www.w3.org/2000/svg";
  const sheet = document.createElementNS(ns, "svg");
  sheet.id = "district-map";
  sheet.setAttribute("aria-hidden", "true");
  root.prepend(sheet);
  const outlines = new Map<string, SVGPathElement>();

  return (blocks: Region["blocks"] | undefined) => {
    const focus = atlas.selected ?? atlas.active;
    const selected = focus?.category === "街区" ? focus.code : undefined;
    const visible = atlas.area === "blocks" && atlas.view.zoom < 0.205;
    sheet.style.display = blocks && (visible || selected) ? "block" : "none";
    if (!blocks || (!visible && !selected)) return;
    const { u, v, turn, elevation, zoom } = atlas.view;
    const { project } = projection(turn, elevation);
    for (const [code, polygons] of Object.entries(blocks)) {
      let path = outlines.get(code);
      if (!path) {
        path = document.createElementNS(ns, "path");
        path.dataset.district = code;
        path.dataset.depth = code.slice(-1);
        outlines.set(code, path);
        sheet.append(path);
      }
      const highlight = code === selected;
      path.style.display = visible || highlight ? "block" : "none";
      if (!visible && !highlight) continue;
      path.toggleAttribute("data-selected", highlight);
      let d = "";
      for (const rings of polygons)
        for (const ring of rings) {
          for (let i = 0; i < ring.length; i += 2) {
            const x = ring[i]!,
              z = ring[i + 1]!;
            const [a, b] = project(x, z, support(x, z));
            d +=
              (i ? "L" : "M") +
              ((a - u) * zoom + innerWidth / 2).toFixed(1) +
              "," +
              ((b - v) * zoom + innerHeight / 2).toFixed(1);
          }
          d += "Z";
        }
      path.setAttribute("d", d);
    }
  };
}

// Street cameras aim at an entrance. Project the whole building (or every
// parcel in the district) for the atlas, including its far corners and roof.
export function frameDistrict(
  atlas: Atlas,
  site: import("./places").Place,
  state: Awaited<ReturnType<typeof import("./world").createWorld>>["atlas"],
  fixedZoom?: number,
) {
  const { turn, elevation } = atlas.view;
  const { project } = projection(turn, elevation);
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  function include(x: number, z: number, h: number) {
    const [u, v] = project(x, z, h);
    left = Math.min(left, u);
    right = Math.max(right, u);
    top = Math.min(top, v);
    bottom = Math.max(bottom, v);
  }
  if (site.category === "建筑") {
    const model = state.neighbouring.find((item) => item.parent?.name === site.code);
    if (!model) return false;
    const { geometry, matrix } = model;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const corner = min.clone();
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) {
          corner.set(x, y, z).applyMatrix4(matrix);
          include(corner.x, corner.z, corner.y);
        }
  } else if (site.category === "街区") {
    for (const [ring] of state.blocks?.[site.code] ?? []) {
      if (!ring) continue;
      for (let i = 0; i < ring.length; i += 2) {
        const x = ring[i]!,
          z = ring[i + 1]!;
        include(x, z, support(x, z));
      }
    }
  }
  if (left >= right || top >= bottom) return false;
  const compact = matchMedia("(pointer:coarse), (max-width:740px)").matches;
  const insetX = compact ? 22 : 315;
  const insetRight = compact && innerWidth < 500 ? 30 : 85;
  const insetTop = innerHeight < 480 ? 64 : 122;
  const insetBottom = Math.min(196, innerHeight * 0.33);
  const zoom =
    fixedZoom ??
    Math.max(
      0.025,
      Math.min(
        2.25,
        (innerWidth - insetX - insetRight) / (right - left),
        (innerHeight - insetTop - insetBottom) / (bottom - top),
      ),
    );
  atlas.moved = true;
  atlas.restore({
    turn,
    elevation,
    zoom,
    u: (left + right) / 2 + (insetRight - insetX) / (2 * zoom),
    v: (top + bottom) / 2 + (insetBottom - insetTop) / (2 * zoom),
  });
  return true;
}
