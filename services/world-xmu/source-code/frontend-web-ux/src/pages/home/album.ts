import type { DirectionalLight, PerspectiveCamera, Scene } from "three";
import { subject, places } from "./album-art";
import { moment, type Place, type Moment } from "./album-lens";
import { SetCamera } from "./album-set";
import { expose, LocalAlbum, makeLetter, savePhoto, type Print } from "./album-prints";
import { indexPage, letterPage, printPage, viewfinder } from "./album-pages";
import { cameraControls } from "./album-controls";
import "./album.css";
import "./album-camera.css";

// Keep the game paused in the same dialog when moving between the letter,
// the viewfinder and a proof. Game input never sees a shutter gesture.
export class Album {
  private set: SetCamera;
  private book = new LocalAlbum();
  private get shots() {
    return this.book.photos;
  }
  private request = 0;
  private place?: Place;
  private shutter = false;
  private controls?: ReturnType<typeof cameraControls>;
  private ready?: Moment;
  get shooting() {
    return this.root.open && !!this.controls;
  }
  get rate() {
    return this.shutter || document.hidden ? 0 : (this.controls?.rate() ?? 1);
  }

  constructor(
    private root: HTMLDialogElement,
    camera: PerspectiveCamera,
    scene: Scene,
    sun: DirectionalLight,
    private canvas: HTMLCanvasElement,
    private district: () => Promise<unknown>,
    private cue: (notes: number[]) => void,
  ) {
    this.set = new SetCamera(scene, sun, camera);
    root.onclose = () => {
      if (!root.open) this.clear();
    };
    root.oncancel = (event) => {
      if (root.dataset.page !== "index") {
        event.preventDefault();
        this.open();
      }
    };
    root.onclick = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-leave]")) root.close();
      else if (target.closest("[data-back]")) this.open();
    };
  }

  private clear() {
    this.request++;
    this.set.hide();
    this.place = undefined;
    this.ready = undefined;
    this.shutter = false;
    this.controls = undefined;
    this.root.onkeydown = null;
    this.root.onwheel = null;
    this.root.scrollTop = 0;
  }
  private page(id: string) {
    this.clear();
    this.root.dataset.page = id;
  }
  private button(selector: string) {
    return this.root.querySelector<HTMLButtonElement>(selector)!;
  }
  open() {
    this.page("index");
    this.book.refresh();
    indexPage(this.root, this.shots, this.book.stored);
    for (const place of places) {
      this.button(`[data-place="${place}"]`).onclick = () => {
        const old = this.shots.find((p) => p.place === place);
        if (old) this.review(old, false);
        else void this.start(place);
      };
    }
    if (this.shots.length === 3) this.button("[data-letter]").onclick = () => this.letter();
    this.button("[data-place]").focus({ preventScroll: true });
  }

  private async start(place: Place) {
    this.page("loading");
    const visit = this.request;
    this.root.innerHTML = `<div class="rollPage rollHead"><strong role="status">正在前往${subject[place].title}…</strong><button data-back>取消</button></div>`;
    this.button("[data-back]").focus();
    try {
      await this.set.prepare(place, this.district());
      if (!this.root.open || visit !== this.request) return;
      this.page("shooting");
      this.place = place;
      this.root.innerHTML = viewfinder(place);
      this.set.begin(place);
      this.controls = cameraControls(this.root, this.set, () => {
        this.shutter = true;
      });
    } catch (e) {
      console.warn(e);
      if (!this.root.open || visit !== this.request) return;
      this.root.querySelector("strong")!.textContent = "没能到达，请返回相册后重试。";
    }
  }
  compose(time: number, delta: number) {
    const controls = this.controls!;
    this.set.lens.fit(this.canvas.clientHeight, controls.height());
    this.set.frame(time, delta);
  }

  // Score the world matrices used for this frame. Drawing and copying the
  // negative must happen in the same tick on non-preserved WebGL buffers.
  capture() {
    const controls = this.controls!,
      place = this.place!;
    const event = this.set.event();
    if (event !== this.ready || !controls.meter.textContent) {
      this.ready = event;
      controls.show(event ? "已入镜 · " + moment[event].title : "拖动镜头调整构图", !!event);
    }
    if (!this.shutter) return;
    this.shutter = false;
    if (!event) {
      controls.show(subject[place].lose, false);
      return;
    }
    try {
      const picture = expose(this.canvas, controls.frame.getBoundingClientRect());
      this.cue([659, 880]);
      this.review({ picture, place, kind: event, amber: this.set.amber }, true);
    } catch (e) {
      console.warn(e);
      controls.show("未能冲印，请再试一次。", false);
    }
  }

  private review(photo: Print, draft: boolean) {
    this.page("proof");
    const retake = this.shots.some((p) => p.place === photo.place);
    printPage(this.root, photo, draft, retake);
    this.button("[data-retry]").onclick = () => void this.start(photo.place);
    this.button("[data-download]").onclick = () =>
      savePhoto(photo.picture, subject[photo.place].title + " · " + moment[photo.kind].title);
    if (!draft) return;
    const keep = this.button("[data-keep]");
    keep.focus({ preventScroll: true });
    keep.onclick = () => {
      if (!this.book.keep(photo)) {
        const notice = this.root.querySelector<HTMLElement>(".rollQuote p")!;
        notice.role = "alert";
        notice.textContent = "另一页改过这张照片。可以先下载这一张，或返回相册看最新的照片。";
        keep.textContent = "仍用这张";
        return;
      }
      if (this.shots.length === 3) {
        this.cue([523, 659, 784, 1047]);
        this.letter();
      } else this.open();
    };
  }

  private letter() {
    this.page("letter");
    const visit = this.request;
    letterPage(this.root, this.shots);
    const save = this.button("[data-save-letter]");
    const notice = this.root.querySelector<HTMLElement>('[role="status"]')!;
    if (!this.book.stored) notice.textContent = "无法写入本机相册，请先保存回信。";
    void makeLetter(this.shots)
      .then((picture) => {
        if (!this.root.open || visit !== this.request) return;
        save.onclick = () => savePhoto(picture, "厦大漫游 · 最后三张");
        save.disabled = false;
        save.textContent = "保存回信";
      })
      .catch((e) => {
        console.warn(e);
        notice.textContent = "拼图生成失败，照片可以单独下载。";
        save.remove();
      });
  }
}
