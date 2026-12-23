// Mean local SSIM on 8x8 windows, computed independently for sRGB channels.
export function similarity(a: Uint8Array, b: Uint8Array, offsetX = 0, offsetY = 0, stride = 256) {
  if (
    a.length !== 256 * 256 * 4 ||
    b.length < 4 * stride * (offsetY + 256) ||
    offsetX + 256 > stride
  )
    throw Error("Invalid crop");
  let score = 0;
  for (let y = 0; y < 256; y += 8)
    for (let x = 0; x < 256; x += 8)
      for (let c = 0; c < 3; c++) {
        let s = 0,
          t = 0,
          u = 0,
          v = 0,
          w = 0;
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 8; i++) {
            const m = a[((y + j) * 256 + x + i) * 4 + c],
              n = b[((offsetY + y + j) * stride + offsetX + x + i) * 4 + c];
            s += m;
            t += n;
            u += m * m;
            v += n * n;
            w += m * n;
          }
        s /= 64;
        t /= 64;
        score +=
          ((2 * s * t + 6.5025) * (2 * (w / 64 - s * t) + 58.5225)) /
          ((s * s + t * t + 6.5025) * (u / 64 + v / 64 - s * s - t * t + 58.5225));
      }
  return Math.max(0, Math.min(1, score / 3072));
}
