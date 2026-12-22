export type SurveyGrid = {
  grid: { cols: number; rows: number };
  cm: string;
  // Absent for the source survey, null for printable, unpredicted deltas.
  predictor?: string | null;
};

// Use four previously decoded neighbours (W, N, NW, NE). Each delta
// identifies one of seven bins. Only the lookup key is clamped.
export const tableSize = 7 ** 4;

function bin(value: number | undefined) {
  return Math.min(3, Math.max(-3, value ?? 0)) + 3;
}

export function neighbourhood(data: Int32Array, at: number, stride: number) {
  const n = at - stride;
  return bin(data[at - 1]) + 7 * (bin(data[n]) + 7 * (bin(data[n - 1]) + 7 * bin(data[n + 1])));
}

// The offline survey uses base64 with seven payload bits per byte. The
// build uses printable characters with five payload bits so Brotli can
// recognize runs of small residuals without a base64 alignment penalty.
export function groundDeltas({ grid, cm, predictor }: SurveyGrid) {
  const stride = grid.cols + 1;
  const height = new Int32Array(stride * (grid.rows + 1));
  const packed = predictor !== undefined;
  const bytes = packed ? cm : atob(cm);
  const bits = packed ? 5 : 7;
  const more = 1 << bits;
  const bias = packed ? 48 : 0;
  let offset = 0;
  function read() {
    let n = 0,
      shift = 0;
    for (;;) {
      const digit = bytes.charCodeAt(offset++) - bias;
      if (!(digit >= 0 && digit < 2 * more) || shift > 30) throw Error("地形数据损坏");
      n |= (digit & (more - 1)) << shift;
      if (digit < more) return n;
      shift += bits;
    }
  }
  let i = 0;
  while (offset < bytes.length) {
    const code = read();
    if (!code) i += read() + (packed ? 3 : 1);
    else {
      const value = packed ? code - 1 : code;
      height[i++] = (value >>> 1) ^ -(value & 1);
    }
  }
  if (i !== height.length) throw Error("地形网格尺寸不符");
  if (packed && predictor !== null) {
    if (predictor.length !== tableSize) throw Error("地形预测表损坏");
    for (let k = 0; k < height.length; k++) {
      height[k] = height[k]! + predictor.charCodeAt(neighbourhood(height, k, stride)) - 80;
    }
  }
  return height;
}
