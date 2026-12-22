import { moment, type Moment, type Place } from "./album-lens";
import { subject } from "./album-art";

export type Print = { place: Place; kind: Moment; picture: string; amber: boolean };
const key = "xmu.graduation.v1";
const jpeg = "data:image/jpeg;base64,";
const source: Record<Moment, Place> = {
  wave: "gate",
  portrait: "gate",
  sky: "beach",
  tide: "beach",
  dip: "lake",
  pair: "lake",
};

// Only the three local screenshots and their authored captions survive a visit.
// A damaged, incompatible or unavailable album cannot affect the player's save.
export function readPrints(raw: string | null): Print[] | undefined {
  if (raw === null) return [];
  if (raw.length > 4200000) return;
  try {
    const items = JSON.parse(raw);
    if (!Array.isArray(items) || items.length > 3) return;
    const found = new Set<Place>();
    const prints: Print[] = [];
    for (const item of items) {
      if (!item || typeof item !== "object") return;
      const { place, kind, picture, amber } = item as Print;
      if (
        typeof kind !== "string" ||
        !Object.hasOwn(source, kind) ||
        source[kind] !== place ||
        found.has(place) ||
        typeof amber !== "boolean" ||
        typeof picture !== "string" ||
        picture.length > 1300000 ||
        !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(picture) ||
        (picture.length - jpeg.length) % 4 !== 0 ||
        !atob(picture.slice(-8)).endsWith("\xff\xd9")
      )
        return;
      prints.push({ place, kind, picture, amber });
      found.add(place);
    }
    return prints;
  } catch {
    return;
  }
}

// Previews never evict a print. Keeping a retake also changes the last scene
// in the farewell, even if the player revisits the first location.
export function keepPrint(prints: Print[], photo: Print) {
  return [...prints.filter((p) => p.place !== photo.place), photo];
}

// A different tab may have kept another shot while this one was framing.
// Merge other scenes, but give the photographer a choice before replacing
// the same one. Never overwrite unrecognised data or discard an unsaved roll.
export class LocalAlbum {
  private raw?: string | null;
  photos: Print[] = [];
  stored = true;
  refresh() {
    if (!this.stored) return;
    try {
      const raw = localStorage.getItem(key);
      if (raw === this.raw) return;
      const photos = readPrints(raw);
      if (!photos) {
        this.stored = false;
        return;
      }
      this.photos = photos;
      this.raw = raw;
    } catch {
      this.stored = false;
    }
  }
  keep(photo: Print) {
    const atPlace = () => this.photos.find((p) => p.place === photo.place)?.picture;
    const before = atPlace();
    this.refresh();
    if (atPlace() !== before) return false;
    this.photos = keepPrint(this.photos, photo);
    if (!this.stored) return true;
    try {
      const next = JSON.stringify(this.photos);
      if (photo.picture.length > 1300000) this.stored = false;
      else {
        localStorage.setItem(key, next);
        this.raw = next;
      }
    } catch {
      this.stored = false;
    }
    return true;
  }
}

// Copy the exact 3:2 viewfinder before the WebGL framebuffer is discarded.
// CSS coordinates and drawing buffer pixels differ on phones and at adaptive quality.
export function expose(world: HTMLCanvasElement, frame: DOMRect) {
  const rect = world.getBoundingClientRect();
  const sx = world.width / rect.width,
    sy = world.height / rect.height;
  const width = Math.min(1200, Math.max(3, Math.round((frame.width * sx) / 3) * 3));
  const photo = document.createElement("canvas");
  photo.width = width;
  photo.height = (width * 2) / 3;
  photo
    .getContext("2d")!
    .drawImage(
      world,
      (frame.x - rect.x) * sx,
      (frame.y - rect.y) * sy,
      frame.width * sx,
      frame.height * sy,
      0,
      0,
      photo.width,
      photo.height,
    );
  const picture = photo.toDataURL("image/jpeg", 0.93);
  if (!picture.startsWith(jpeg)) throw new Error("相片生成失败");
  return picture;
}

export function photoImage(photo: Print) {
  const image = new Image();
  image.alt = subject[photo.place].title + " · " + moment[photo.kind].title;
  image.src = photo.picture;
  return image;
}

export function savePhoto(src: string, name: string) {
  const link = document.createElement("a");
  link.download = name + ".jpg";
  link.href = src;
  link.click();
}

// A keepsake laid out for a phone screen, in the order the player chose.
export async function makeLetter(photos: Print[]) {
  const images = photos.map(photoImage);
  await Promise.all(images.map((image) => image.decode()));
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1760;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fcf4df";
  ctx.fillRect(0, 0, 1200, 1760);
  const text = (
    label: string,
    x: number,
    y: number,
    size: number,
    color = "#1c4747",
    weight = 500,
  ) => {
    ctx.font = `${weight} ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(label, x, y);
  };
  ctx.fillStyle = "#14514d";
  ctx.fillRect(0, 0, 1200, 191);
  text("最后三张", 64, 100, 70, "#fff8dd", 700);
  text("厦门大学   /   思明校区", 67, 153, 28, "#f3d6a4");
  text("毕业留影", 951, 102, 44, "#f5c567", 650);
  for (const [i, photo] of photos.entries()) {
    const y = 244 + i * 425;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(56, y - 12, 564, 385);
    ctx.drawImage(images[i]!, 68, y, 540, 360);
    const entry = moment[photo.kind];
    text(
      `0${i + 1}   /   ${subject[photo.place].title}   ·   ${photo.amber ? "日落" : "晴天"}`,
      666,
      y + 45,
      28,
      "#9f452e",
      650,
    );
    text(entry.title, 666, y + 119, 51, "#144e4b", 700);
    const lines = entry.reply.match(/.{1,13}(?![。！？，])/gu) ?? [];
    lines.forEach((line, index) => text(line, 666, y + 204 + index * 48, 33, "#334d4a"));
  }
  ctx.fillStyle = "#d49b76";
  ctx.fillRect(59, 1508, 1080, 3);
  text(moment[photos[2]!.kind].ending, 60, 1591, 36);
  text("阿禾   ·   厦大漫游", 841, 1694, 33, "#9c462d", 650);
  return canvas.toDataURL("image/jpeg", 0.93);
}
