import { expect, test } from "bun:test";
import { navigation } from "../src/navigation";
import { Explorer } from "../src/player";
import { Journal, photoKey, saveKey, type Photo } from "../src/progress";

const picture: Photo = { src: "data:image/jpeg;base64,/9j/2Q==", date: 1, evening: false };

function local() {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value);
    },
  };
  const player = new Explorer(navigation());
  function open() {
    const journal = new Journal(storage);
    journal.read(player);
    return journal;
  }
  return { saved, storage, player, open };
}

test("an unreadable postcard is preserved while the rest of the album remains usable", () => {
  const { saved, open } = local();
  for (const raw of [
    "",
    "null",
    "{}",
    "malformed",
    JSON.stringify({ ...picture, src: "data:," }),
  ]) {
    saved.set(photoKey("statue"), raw);
    const journal = open();
    expect(journal.warning).toContain("照片");
    expect(journal.album.has("statue")).toBe(false);
    expect(journal.take("statue", picture)).toBe(false);
    expect(saved.get(photoKey("statue"))).toBe(raw);
    expect(journal.take("bridge", picture)).toBe(true);
    expect(open().album.get("bridge")).toEqual(picture);
  }
});

test("a stale tab can still download its shot without replacing the other tab's photo", () => {
  const { open } = local();
  const first = open(),
    second = open();
  const dusk = { ...picture, date: 2, evening: true };
  expect(first.take("statue", picture)).toBe(true);
  expect(second.take("statue", dusk)).toBe(false);
  expect(second.album.get("statue")).toEqual(dusk);
  expect(open().album.get("statue")).toEqual(picture);
  expect(second.take("bridge", dusk)).toBe(true);
  expect(open().album.get("bridge")).toEqual(dusk);
});

test("a capture too large to restore leaves the last saved picture intact", () => {
  const { open } = local();
  const journal = open();
  expect(journal.take("statue", picture)).toBe(true);
  const large = { ...picture, src: "data:image/jpeg;base64," + "A".repeat(1_300_000) };
  expect(journal.take("statue", large)).toBe(false);
  expect(journal.album.get("statue")).toBe(large);
  expect(open().album.get("statue")).toEqual(picture);
});

test("the next flush retries a temporary storage error and rechecks for newer progress", () => {
  for (const newer of [false, true]) {
    const { storage, saved, player, open } = local();
    const journal = open();
    const write = storage.setItem;
    storage.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
    journal.touch();
    journal.flush(player, true);
    expect(journal.warning).toContain("存储空间");
    expect(saved.has(saveKey)).toBe(false);
    storage.setItem = write;
    if (newer) {
      const other = open();
      other.touch();
      other.flush(player, false);
    }
    journal.flush(player, true);
    expect(saved.has(saveKey)).toBe(true);
    expect(JSON.parse(saved.get(saveKey)!).evening).toBe(!newer);
    if (newer) expect(journal.warning).toContain("其他页面");
    else expect(journal.warning).toBe("");
  }
});
