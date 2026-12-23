// Entirely synthesized and opt-in. The AudioContext starts within the
// button gesture, and no oscillators or timeouts run while at rest.
export function createSound(ctx: AudioContext) {
  function note(pitch: number, length: number, volume: number, delay = 0) {
    if (ctx.state !== "running") return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + delay;
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, start);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.81, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length);
  }
  return {
    bell() {
      note(848, 0.28, 0.076);
      note(1256, 0.38, 0.043, 0.085);
    },
    step(ride: boolean) {
      note(ride ? 284 : 112, 0.095, 0.032);
    },
    jump() {
      note(450, 0.14, 0.044);
    },
    capture() {
      note(1300, 0.09, 0.075);
      note(620, 0.084, 0.05, 0.065);
    },
  };
}
