// Short, locally synthesised cues. Audio is opt-in and starts on a gesture.
export function sounds() {
  let ctx: AudioContext | undefined;
  let phase = 0;
  function wake() {
    if (!window.AudioContext) return;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  }
  function tone(hz: number, len: number, peak: number, delay = 0, end = hz) {
    if (!ctx || ctx.state !== "running") return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + len);
    gain.gain.setValueAtTime(0.00001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.00001, t + len);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len);
  }
  return {
    wake,
    award() {
      tone(660, 0.36, 0.13);
      tone(990, 0.51, 0.12, 0.11);
    },
    walk(metres: number) {
      if (metres - phase < 1.65) return;
      phase = metres;
      tone(122, 0.115, 0.11, 0, 59);
      tone(262, 0.063, 0.022, 0.016, 82);
    },
  };
}
