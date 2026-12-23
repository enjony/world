// Generate quiet water, wind and motor layers locally after an explicit unmute.
export function ambience(context: AudioContext) {
  const samples = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const noise = samples.getChannelData(0);
  let last = 0;
  for (let i = 0; i < noise.length; i++) {
    last = 0.975 * last + 0.022 * (Math.random() * 2 - 1);
    noise[i] = last;
  }
  const water = context.createBufferSource();
  water.buffer = samples;
  water.loop = true;
  const breeze = context.createGain();
  water.connect(breeze).connect(context.destination);
  water.start();
  const motor = context.createOscillator(),
    gain = context.createGain();
  motor.type = "triangle";
  gain.gain.value = 0;
  motor.connect(gain).connect(context.destination);
  motor.start();
  let stamp = -1;
  return (ride: string, speed: number, settled = false) => {
    const t = context.currentTime;
    if (!settled && t - stamp < 0.08) return;
    stamp = t;
    const power = Math.min(1, Math.abs(speed) / 14);
    breeze.gain.setTargetAtTime(ride === "flight" ? 0.42 : 0.18 + power * 0.06, t, 0.16);
    gain.gain.setTargetAtTime(
      ride === "car" || ride === "bike" ? 0.013 + power * 0.017 : 0,
      t,
      0.12,
    );
    motor.frequency.setTargetAtTime((ride === "bike" ? 69 : 48) + power * 95, t, 0.1);
  };
}
