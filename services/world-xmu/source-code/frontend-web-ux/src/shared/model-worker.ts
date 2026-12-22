import { unpackSite } from "../campus/site-transfer";
import { ZSTDDecoder } from "three/addons/libs/zstddec.module.js";
import { decodeModel, type PackedModel } from "./expand-model";

// Larger layers use a short-lived decoder. Only this worker needs WASM.
// Announce readiness after initialization so a browser that blocks WASM
// can reuse the downloaded buffer with the main thread's JS decoder.
const decoder = new ZSTDDecoder();
void decoder.init().then(
  () => {
    self.onmessage = ({ data }: MessageEvent<PackedModel>) => {
      const bytes = decodeModel(data, (frame, size) => decoder.decode(frame, size), unpackSite);
      postMessage(bytes, { transfer: [bytes] });
    };
    postMessage("ready");
  },
  () => postMessage(null),
);
