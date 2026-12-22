import { unpackHero } from "../pages/home/hero-transfer";
import { decompress } from "fzstd";
import { maxModelBytes } from "./download";
import { unpackGeometry } from "./geometry-transfer";
import { unpackSiming } from "../pages/home/siming-transfer";

export type ModelEncoding = "hero" | "siming" | "geometry" | "site";
export type PackedModel = { buffer: ArrayBuffer; raw: number; encoding: ModelEncoding };

type SiteDecoder = (bytes: ArrayBuffer) => ArrayBuffer;

export function expandModel(model: PackedModel, site?: SiteDecoder) {
  return decodeModel(model, (bytes) => decompress(bytes), site);
}

// Keep the allocation tied to the reviewed manifest. The digest of every
// part has already been checked before this data reaches the decoder.
export function decodeModel(
  { buffer, raw, encoding }: PackedModel,
  decode: (frame: Uint8Array, size: number) => Uint8Array,
  site?: SiteDecoder,
) {
  if (!Number.isSafeInteger(raw) || raw < 24 || raw > maxModelBytes || raw % 4)
    throw Error("模型文件清单不完整");
  // Small single-segment GLBs use Zstandard's two-byte size with a
  // bias of 256. The larger frames keep their four-byte size field.
  const frame = new DataView(buffer);
  const flags = frame.getUint8(4);
  if (
    frame.getUint32(0, true) !== 0xfd2fb528 ||
    (flags !== 0xa0 && flags !== 0x80 && flags !== 0x60) ||
    (flags === 0x60
      ? frame.getUint16(5, true) + 256
      : frame.getUint32(flags === 0xa0 ? 5 : 6, true)) !== raw
  )
    throw Error("模型压缩数据异常");
  // fzstd returns a view with a small prefix for its decoder state.
  // GLTFLoader takes ownership of a zero-offset, exact-length buffer.
  const expanded = decode(new Uint8Array(buffer), raw);
  if (expanded.length !== raw) throw Error("模型文件大小异常");
  const bytes =
    expanded.buffer instanceof ArrayBuffer && expanded.buffer.byteLength === raw
      ? expanded.buffer
      : expanded.slice().buffer;
  const header = new DataView(bytes);
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== raw ||
    header.getUint32(12, true) + 20 > raw ||
    header.getUint32(16, true) !== 0x4e4f534a
  )
    throw Error("模型文件不完整");
  if (encoding === "hero") return unpackHero(bytes);
  if (encoding === "site") {
    if (!site) throw Error("缺少地形解码器");
    return site(bytes);
  }
  return encoding === "siming" ? unpackSiming(bytes) : unpackGeometry(bytes);
}
