// Visual weight transfer on the sprung body. Steering, wheel contact and travel
// are resolved first, so a stopped car cannot lean just by turning the wheel.
function unit(v: number) {
  return Math.min(1, Math.max(0, v));
}

class Spring {
  value = 0;
  rate = 0;
  advance(target: number, dt: number) {
    // Exact critically damped step for a piecewise constant load.
    const w = 19;
    const offset = this.value - target;
    const v = this.rate + w * offset;
    const decay = Math.exp(-w * dt);
    this.value = target + decay * (offset + v * dt);
    this.rate = (this.rate - w * v * dt) * decay;
  }
}

export class DriveMotion {
  private nose = new Spring();
  private side = new Spring();
  get pitch() {
    return this.nose.value;
  }
  get roll() {
    return this.side.value;
  }
  pull = 0;
  brake = 0;
  scrub = 0;
  hit = 0;

  reset() {
    this.nose.value = this.nose.rate = this.side.value = this.side.rate = 0;
    this.pull = this.brake = this.scrub = this.hit = 0;
  }

  step(dt: number, before: number, speed: number, turn: number, braking: boolean) {
    if (dt <= 0) return;
    const acceleration = (speed - before) / dt;
    const lateral = (turn * (before + speed)) / (2 * dt);
    const pitch = Math.max(-0.018, Math.min(0.018, acceleration * 0.00168));
    const roll = Math.max(-0.021, Math.min(0.021, lateral * 0.0018));
    // 1.42 m from the origin to the front axle, 0.87 m to the hub.
    // Keep the arch travel inside the 36 mm wheel liner clearance at full lock.
    const scale = Math.min(1, 0.031 / (1.42 * Math.abs(pitch) + 0.87 * Math.abs(roll)));
    this.nose.advance(pitch * scale, dt);
    this.side.advance(roll * scale, dt);
    const blend = 1 - Math.exp(-dt * 15);
    const load = acceleration * Math.sign(speed || before);
    this.pull += (unit(load / 8.4) - this.pull) * blend;
    this.brake += (braking && Math.abs(before) > 0.3 ? 1 - this.brake : -this.brake) * blend;
    this.scrub += (unit((Math.abs(lateral) - 7) / 16) - this.scrub) * blend;
    const lost = Math.abs(before) - Math.abs(speed);
    this.hit = Math.max(this.hit * Math.exp(-dt * 11), lost > 2.5 && lost > dt * 27 ? lost : 0);
  }
}
