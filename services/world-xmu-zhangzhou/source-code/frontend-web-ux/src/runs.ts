// Paired with sculta/runs.py. One byte per short run keeps the fine survey
// compact even before transport compression. Padding is only for GPU rows.
export function readRuns(
  data: ArrayBuffer,
  cells: number,
  bits: number,
  limit: number,
  stride = 1,
) {
  const bytes = new Uint8Array(data);
  const header = new DataView(data);
  if (
    bytes.length < 9 ||
    header.getUint32(0, true) !== 0x325a5a57 ||
    header.getUint32(4, true) !== cells ||
    bytes[8] !== bits
  )
    throw Error("测绘数据版本不一致");
  const labels = new Uint8Array(stride * Math.ceil(cells / stride));
  const mask = (1 << bits) - 1,
    escape = 255 >> bits;
  let at = 0,
    i = 9;
  while (i < bytes.length) {
    const token = bytes[i++]!,
      code = token & mask;
    let run = token >> bits;
    if (run === escape) {
      // All supported grids have at most 2^24 cells (four base-128 groups).
      let shift = 0,
        digit;
      do {
        if (i >= bytes.length || shift > 21) throw Error("无效的测绘长度");
        digit = bytes[i++]!;
        run += (digit & 127) << shift;
        shift += 7;
      } while (digit & 128);
    }
    const end = at + run + 1;
    if (end > cells || code > limit) throw Error("无效的测绘数据");
    if (code) labels.fill(code, at, end);
    at = end;
  }
  if (at !== cells) throw Error("测绘数据不完整");
  return labels;
}
