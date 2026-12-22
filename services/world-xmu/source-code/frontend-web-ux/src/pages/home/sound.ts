import type { Game } from "./game";

// Local synthesis keeps the soundscape independent of the network.
function tone(c: AudioContext, hz: number, level: number, at: number, duration: number) {
  const osc = c.createOscillator(),
    mix = c.createGain();
  osc.frequency.value = hz;
  mix.gain.setValueAtTime(0.0001, at);
  mix.gain.exponentialRampToValueAtTime(level, at + 0.008);
  mix.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(mix).connect(c.destination);
  osc.start(at);
  osc.stop(at + duration + 0.01);
}
function ambience(c: AudioContext) {
  const noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const wind = c.createBufferSource(),
    filter = c.createBiquadFilter(),
    surf = c.createGain();
  filter.type = "lowpass";
  filter.frequency.value = 740;
  wind.loop = true;
  wind.buffer = noise;
  wind.connect(filter).connect(surf).connect(c.destination);
  wind.start();
  const motor = c.createOscillator(),
    gain = c.createGain(),
    muffle = c.createBiquadFilter();
  motor.type = "sawtooth";
  muffle.frequency.value = 340;
  gain.gain.value = 0;
  surf.gain.value = 0;
  motor.connect(muffle).connect(gain).connect(c.destination);
  motor.start();
  let last = 0,
    step = 0;
  return (g: Game, paused: boolean) => {
    const t = c.currentTime;
    const v = Math.abs(g.speed);
    const coast = Math.max(0, (g.subject.z - 145) / 145);
    surf.gain.setTargetAtTime(
      paused
        ? 0
        : g.flying
          ? 0.055 + v * 0.0015
          : 0.022 + coast * (0.14 + 0.04 * Math.sin(t * 1.6)),
      t,
      0.17,
    );
    gain.gain.setTargetAtTime(
      !paused && (g.driving || g.biking || g.boating) ? 0.028 + Math.min(v, 32) * 0.0017 : 0,
      t,
      0.06,
    );
    motor.frequency.setTargetAtTime((g.biking ? 73 : 43) + v * 3.7 + Math.sin(t * 9), t, 0.045);
    if (!paused && last < g.visited.size)
      [659, 830, 988].forEach((f, i) => tone(c, f, 0.066, t + i * 0.09, 0.48));
    if (!paused && !g.driving && g.stride && step !== Math.floor(g.stride / Math.PI))
      tone(c, 127, 0.076, t, 0.092);
    step = Math.floor(g.stride / Math.PI);
    last = g.visited.size;
  };
}
export function audio() {
  const button = document.querySelector<HTMLButtonElement>("#audio")!;
  let ctx: AudioContext | undefined, update: ReturnType<typeof ambience> | undefined;
  let on = false;
  if (!window.AudioContext) button.hidden = true;
  button.onclick = () => {
    if (!ctx) {
      ctx = new AudioContext();
      update = ambience(ctx);
    }
    on = !on;
    button.setAttribute("aria-pressed", String(on));
    if (on) void ctx.resume();
    else void ctx.suspend();
  };
  document.addEventListener("visibilitychange", () => {
    if (on && ctx) void (document.hidden ? ctx.suspend() : ctx.resume());
  });
  const tick = (g: Game, paused: boolean) => {
    if (on) update?.(g, paused);
  };
  function cue(notes: number[]) {
    if (!on || !ctx || document.hidden) return;
    const c = ctx;
    notes.forEach((frequency, i) => tone(c, frequency, 0.052, c.currentTime + i * 0.076, 0.29));
  }
  return Object.assign(tick, { cue });
}
