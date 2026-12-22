import { expandLandmark } from "./landmark-format";

self.onmessage = async ({ data }: MessageEvent<ArrayBuffer>) => {
  try {
    const mesh = await expandLandmark(data);
    self.postMessage(mesh, {
      transfer: [mesh.positions.buffer, mesh.normals.buffer, mesh.colors.buffer, mesh.index.buffer],
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
