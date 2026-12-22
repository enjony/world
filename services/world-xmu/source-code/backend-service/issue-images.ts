import { imageBytes, imageEdge, imageLimit } from "./issue-types";

// The browser reduces originals before transfer. Only this endpoint has a
// larger body budget. Keep the room for form fields and multipart boundaries.
export const submissionBytes = 5 * 1024 * 1024;
export type Attachment = { digest: string; full: Uint8Array; thumb: Uint8Array };
export type Upload = { files: File[]; fields: Record<string, unknown> };

export async function readForm(request: Request): Promise<Upload | null> {
  const data = await request.formData().catch(() => null);
  if (!data) return null;
  const files: File[] = [];
  const fields: Upload["fields"] = Object.create(null);
  for (const [key, value] of data) {
    if (key === "images") {
      if (!(value instanceof File) || !value.size || files.length >= imageLimit) return null;
      files.push(value);
    } else {
      if (typeof value !== "string" || Object.hasOwn(fields, key)) return null;
      fields[key] = value;
    }
  }
  return { files, fields };
}

// One photo at a time. Reject oversized dimensions before allocating a
// pixel buffer. Only server-encoded still images can leave the API.
export async function prepareImages(files: File[]) {
  const result: Attachment[] = [];
  for (const file of files) {
    if (!file.size || file.size > imageBytes) return null;
    const bytes = await file.bytes();
    const digest = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
    const options = { maxPixels: imageEdge * imageEdge };
    const source = new Bun.Image(bytes, options);
    const { format, width, height } = await source.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || width > imageEdge || height > imageEdge)
      return null;
    const full = await source.jpeg({ quality: 90 }).bytes();
    if (full.length > imageBytes * 2) return null;
    const thumb = await new Bun.Image(full, options)
      .resize(240, 240, { fit: "inside", withoutEnlargement: true, filter: "bilinear" })
      .jpeg({ quality: 78 })
      .bytes();
    result.push({ digest, full, thumb });
  }
  return result;
}
