// Reuse the existing 32 px crest for browser tabs. The complete multi-size
// ICO and the high-resolution touch icon remain available to other clients.
export function tabIcon(ico: Buffer) {
  if (ico.length < 6 || ico.readUInt16LE(2) !== 1) return;
  const count = ico.readUInt16LE(4);
  if (6 + 16 * count > ico.length) return;
  for (let i = 0; i < count; i++) {
    const at = 6 + 16 * i;
    if (ico[at] !== 32 || ico[at + 1] !== 32) continue;
    const start = ico.readUInt32LE(at + 12);
    const size = ico.readUInt32LE(at + 8);
    if (size < 24 || size > 4096 || start + size > ico.length) continue;
    const png = ico.subarray(start, start + size);
    if (png.toString("hex", 0, 8) === "89504e470d0a1a0a")
      return (
        '<link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,' +
        png.toString("base64") +
        '" />'
      );
  }
}
