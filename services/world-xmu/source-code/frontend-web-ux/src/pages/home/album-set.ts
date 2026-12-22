import * as T from "three";
import { furongLevel } from "./heightmap";
import { setLight, sunVector } from "./light-study";
import { decide, Lens, type Place } from "./album-lens";

export class SetCamera {
  private current?: Place;
  private figure?: ReturnType<typeof import("./album-graduate").graduate>;
  private kite?: ReturnType<typeof import("./album-kite").paperKite>;
  private birds: T.Mesh[];
  private temp = new T.Vector3();
  private close = false;
  private high = false;
  private age = 0;
  private state = 0;
  private light = 0;
  readonly lens: Lens;

  constructor(
    private scene: T.Scene,
    private sun: T.DirectionalLight,
    private camera: T.PerspectiveCamera,
  ) {
    this.birds = [0, 1].map((i) => scene.getObjectByName("Furong swan " + i) as T.Mesh);
    this.lens = new Lens(camera);
  }

  // Mark and attach models once. Retakes reuse them even if a shot was
  // cancelled while the chunk was in transit.
  private add(group: T.Group) {
    group.visible = false;
    this.scene.add(group);
    this.scene.userData.lightAddedMeshes?.(group);
  }
  async prepare(place: Place, district: Promise<unknown>) {
    // Direct story links can still be running on the four entrance tiles.
    // Import the code now but sample heights after installing the full survey.
    if (place === "gate" && !this.figure) {
      const [{ graduate }] = await Promise.all([import("./album-graduate"), district]);
      if (!this.figure) {
        this.figure = graduate();
        this.add(this.figure.figure);
      }
    }
    if (place === "beach" && !this.kite) {
      const [{ paperKite }] = await Promise.all([import("./album-kite"), district]);
      if (!this.kite) {
        this.kite = paperKite();
        this.add(this.kite.group);
      }
    }
    await district;
  }
  begin(place: Place) {
    this.hide();
    this.current = place;
    this.age = 10;
    this.high = this.close = false;
    this.state = 0;
    if (place === "gate") this.figure!.figure.visible = true;
    if (place === "beach") this.kite!.group.visible = true;
    this.reset();
    this.lighting(place === "beach" ? 1 : 0);
  }
  reset() {
    if (this.current === "gate") this.lens.set(...this.figure!.camera);
    else if (this.current === "beach") this.lens.set(...this.kite!.camera);
    else if (this.close)
      this.lens.set(-545.34, furongLevel + 0.64, -246.04, -548.07, furongLevel + 0.4, -246.37, 31);
    else
      this.lens.set(-544.33, furongLevel + 0.94, -245.72, -548.02, furongLevel + 0.65, -247.06, 41);
  }
  lighting(mode: number) {
    this.light = mode;
    setLight(this.scene, this.sun, mode);
    this.sun.target.position.copy(this.camera.position);
    this.sun.position.copy(this.camera.position).addScaledVector(sunVector, 67);
  }
  get amber() {
    return this.light === 1;
  }
  get action() {
    if (this.current === "gate") return "喊阿禾";
    if (this.current === "beach") return this.high ? "收线" : "放线";
    return this.close ? "退到岸边" : "贴近水面";
  }
  interact() {
    if (this.current === "gate") this.age = 0;
    else if (this.current === "beach") this.high = !this.high;
    else {
      this.close = !this.close;
      this.reset();
    }
  }
  frame(t: number, dt: number) {
    this.age += dt;
    if (this.current === "gate") this.state = this.figure!.animate(t, this.age);
    if (this.current === "beach") {
      this.state = T.MathUtils.damp(this.state, this.high ? 1 : 0, 2.1, dt);
      this.kite!.animate(t, this.state);
    }
  }
  private at(object: T.Object3D, x: number, y: number, z: number) {
    return this.lens.project(this.temp.set(x, y, z).applyMatrix4(object.matrixWorld));
  }
  // Read the actual world transforms after drawing. The neck shape is a
  // linear blend between the two head centres used by swans.ts.
  private bird(body: T.Mesh) {
    const bent = body.morphTargetInfluences![0]!;
    return [
      this.at(body, 0.474 + 0.351 * bent, 0.73 - 0.519 * bent, 0),
      this.at(body, -0.37, 0.18, 0),
    ] as const;
  }
  event() {
    if (this.current === "lake") {
      const [bird, other] = this.birds;
      return decide(
        "lake",
        [...this.bird(bird!)],
        [...this.bird(other!)],
        bird!.morphTargetInfluences![0]!,
      );
    }
    if (this.current === "gate") {
      const { face, hand, cap } = this.figure!;
      for (const x of [-0.174, 0.174])
        for (const z of [-0.174, 0.174]) if (!this.at(cap, x, 0.01, z).inside) return;
      return decide(
        "gate",
        [this.at(face, 0, 0.26, 0), this.at(face, 0, -0.18, 0)],
        [this.at(hand, -0.045, -0.399, 0), this.at(hand, 0.045, -0.402, 0)],
        this.state,
      );
    }
    const { wing } = this.kite!;
    const tips = [this.at(wing, 0, 0.92, 0), this.at(wing, 0, -0.98, 0)];
    if (!tips.every((p) => p.inside)) return;
    return decide(
      "beach",
      [this.at(wing, -1.24, 0.12, -0.18), this.at(wing, 1.24, 0.12, -0.18)],
      [],
      this.state,
    );
  }
  hide() {
    this.current = undefined;
    if (this.figure) this.figure.figure.visible = false;
    if (this.kite) this.kite.group.visible = false;
  }
}
