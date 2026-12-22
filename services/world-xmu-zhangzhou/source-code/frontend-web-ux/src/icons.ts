const icons: Record<string, string> = {
  eye: "M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  person: "M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2M16 6.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.2",
  orbit: "M19 7a9 9 0 1 0 2 9M20 2v6h-6M12 8v8m-3-4h6",
  move: "M12 2v20M2 12h20M8 6l4-4 4 4m-8 12 4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4",
  pause: "M8 5v14M16 5v14",
  muted: "M3 9h4l5-5v16l-5-5H3zM16 10l5 5m-5 0 5-5",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6",
  tree: "m12 2 6 8h-3l5 7H4l5-7H6zM12 17v5",
  terrain: "M8 6 2 19h7zm8 0 6 13h-7zM12 3v4m0 4v3m0 4v3",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0z",
  share: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  map: "M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  moon: "M21 14A9 9 0 1 1 10 3a8.7 8.7 0 0 0 11 11z",
  more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
  arrow: "M12 3l8 18-8-4-8 4z",
  close: "M6 6l12 12M18 6L6 18",
  up: "M5 13l7-7 7 7M5 19l7-7 7 7",
  down: "M5 5l7 7 7-7M5 11l7 7 7-7",
  fast: "M5 5l7 7-7 7M12 5l7 7-7 7",
  bike: "M9 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0zm13 0a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0zM5.5 16L9 8h7m2.5 8L15 4h-3M9 8l3 8H6m6 0 4-8M6 6h4",
  bird: "M2 6c5 .4 8 2.2 10 5 2-3.4 6-5.5 10-6l-3.5 5 1.3.7-4.3 3L12 20l-4-6-4-2.7L6 10z",
  stamp: "M4 17v-3l5-2V9C5 1 19 1 15 9v3l5 2v3zM4 21h16",
  back: "M20 12H4m7-7-7 7 7 7",
  list: "M4 6h16M4 12h16M4 18h16",
  flag: "M5 21V4c6-5 9 4 15-1v10c-5 5-10-4-15 1",
  walk: "M15 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0zM5 12l3-4 5-1 3 5h4m-7-5-3 7 5 3 2 5M10 14l-1 4-5 3",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  locate: "M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0zM12 2v5m0 10v5M2 12h5m10 0h5",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  speaker: "M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-9q6 6 0 12",
  gate: "M3 9q6-1 9-6 3 5 9 6zM6 9v11m12-11v11M3 20h18m-12 0v-5a3 3 0 0 1 6 0v5",
  save: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  check: "M4 12l5 5L20 6",
};
export function icon(name: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="' +
    (name === "pause" ? 3.5 : 1.7) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name] +
    '"/></svg>'
  );
}
export function renderIcons() {
  document
    .querySelectorAll<HTMLElement>("[data-icon]")
    .forEach((button) => button.insertAdjacentHTML("afterbegin", icon(button.dataset.icon!)));
}
