import { footing, passingBus, propulsion, steps, wash } from "./acoustics";
import type { Game } from "./game";

// All voices are generated here. One short noise buffer is shared by the
// wind, surf, wheels, steps and brake hiss. No microphone or media requests.
export function soundscape(c: AudioContext) {
  function gain(level: number, to: AudioNode) {
    const node = c.createGain();
    node.gain.value = level;
    node.connect(to);
    return node;
  }
  function filter(type: BiquadFilterType, hz: number, to: AudioNode) {
    const node = c.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = 0.64;
    node.connect(to);
    return node;
  }
  function move(param: AudioParam, value: number, seconds = 0.07) {
    param.setTargetAtTime(value, c.currentTime, seconds);
  }
  const output = gain(0.82, c.destination);
  const scene = gain(0, output);
  const near = gain(1, scene);
  const air = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const samples = air.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function noise(type: BiquadFilterType, hz: number, to: AudioNode) {
    const level = gain(0, to);
    const band = filter(type, hz, level);
    const source = c.createBufferSource();
    source.buffer = air;
    source.loop = true;
    source.connect(band);
    source.start(0, Math.random() * 2);
    return (amount: number, frequency: number) => {
      move(level.gain, amount, 0.086);
      move(band.frequency, frequency, 0.09);
    };
  }
  function voice(type: OscillatorType, to: AudioNode) {
    const level = gain(0, to);
    const osc = c.createOscillator();
    osc.type = type;
    osc.connect(level);
    osc.start();
    return (hz: number, volume: number) => {
      move(osc.frequency, hz, 0.048);
      move(level.gain, volume, 0.052);
    };
  }
  function hit(at: number, length: number, level: number, to: AudioNode) {
    const envelope = gain(0, to);
    envelope.gain.setValueAtTime(0.00001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.00001, at + length);
    return envelope;
  }
  function note(
    from: number,
    to: number,
    level: number,
    at: number,
    length: number,
    dest: AudioNode = near,
  ) {
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    osc.connect(hit(at, length, level, dest));
    osc.start(at);
    osc.stop(at + length + 0.01);
  }
  function rustle(hz: number, level: number, length: number, pan = 0) {
    const t = c.currentTime;
    const sample = c.createBufferSource();
    sample.buffer = air;
    const side = c.createStereoPanner();
    side.pan.value = pan;
    side.connect(near);
    sample.connect(filter("bandpass", hz, hit(t, length, level, side)));
    sample.start(t, Math.random() * 2, length + 0.01);
  }

  // Two early reflections from the tunnel walls. No feedback loop or
  // lingering echoes after the rider emerges or pauses.
  const room = gain(0, scene);
  for (const side of [-1, 1]) {
    const delay = c.createDelay(0.15),
      panner = c.createStereoPanner();
    delay.delayTime.value = side < 0 ? 0.047 : 0.088;
    panner.pan.value = side * 0.62;
    near
      .connect(delay)
      .connect(panner)
      .connect(filter("lowpass", 1790, room));
  }
  const wind = noise("lowpass", 520, scene);
  const surf = noise("bandpass", 460, scene);
  const rolling = noise("bandpass", 1050, near);
  const traction = noise("bandpass", 2180, near);
  const motor = voice("triangle", near);
  const harmonic = voice("sine", near);
  const transit = c.createStereoPanner();
  transit.connect(scene);
  const bus = voice("triangle", transit);
  const tyres = noise("lowpass", 580, transit);

  let running = false;
  let tickAt = -1;
  let surveyAt = -1;
  let callsAt = 1.2;
  let coast = 0;
  let stride = 0;
  let location = -1;
  let stamps = -1;
  let contacts = 0;
  let impulse = 0;
  let parachute = false;
  let onWater = false;

  function silence() {
    if (!running) return;
    running = false;
    move(scene.gain, 0, 0.019);
  }

  function cue(notes: number[]) {
    if (document.hidden || c.state !== "running") return;
    // The finish can coincide with a menu opening. Keep the result cue
    // independent from the muted world.
    notes.forEach((hz, i) => {
      const t = c.currentTime + i * 0.078;
      note(hz, hz, 0.049, t, 0.34, output);
      note(hz * 2.005, hz * 2, 0.008, t, 0.125, output);
    });
  }

  function tick(g: Game, paused: boolean) {
    if (paused || document.hidden || c.state !== "running") return silence();
    const t = c.currentTime;
    const relocated = location !== g.relocations;
    const resume = !running || relocated;
    if (resume) {
      running = true;
      location = g.relocations;
      move(scene.gain, 1, 0.044);
      surveyAt = tickAt = -1;
    }
    const step = Math.floor(g.stride / Math.PI);
    const v = Math.abs(g.speed);
    const bumps = g.crowd?.contacts ?? 0;
    if (!resume) {
      if (step > stride && !g.driving && !g.biking && !g.flying && !g.boating) {
        const [base, hz, tail, scale] = steps[footing(g)];
        const force = scale * (0.63 + Math.min(v, 10) * 0.052);
        const variation = 0.96 + Math.random() * 0.08;
        note(base * variation, base * 0.49, 0.051 * force, t, tail);
        rustle(hz * variation, 0.13 * force, tail * 1.27, step % 2 ? 0.18 : -0.18);
      }
      if (bumps > contacts) {
        rustle(510, 0.13, 0.19);
        note(107, 52, 0.057, t, 0.13);
      } else if (g.drive.hit > impulse + 1) {
        const force = Math.min(1, g.drive.hit / 15);
        note(91, 34, 0.13 * force, t, 0.32);
        rustle(750, 0.24 * force, 0.18);
      }
      if (g.falling && !parachute) rustle(410, 0.24, 0.75);
      if (onWater !== g.boating) rustle(950, 0.21, 0.5);
      if (stamps >= 0 && g.visited.size > stamps) cue([659, 830, 988]);
    }
    stride = step;
    stamps = g.visited.size;
    contacts = bumps;
    impulse = g.drive.hit;
    parachute = g.falling;
    onWater = g.boating;

    // Events above stay frame-synchronous. Smooth the continuous mix at
    // 40 Hz and sample the surroundings at 8 Hz.
    if (t < tickAt) return;
    tickAt = t + 0.025;
    const tunnel = g.underground;
    const open = !tunnel && !g.flying;
    const road = g.driving || (g.biking && !g.flying);
    if (t >= surveyAt) {
      surveyAt = t + 0.125;
      coast = open ? wash(g.subject.x, g.subject.z, g.height) : 0;
      const traffic = open
        ? passingBus(g.subject, g.height, g.view, g.crowd?.buses ?? [])
        : undefined;
      const level = traffic?.level ?? 0;
      const speed = traffic?.speed ?? 0;
      move(transit.pan, traffic?.pan ?? 0, 0.1);
      bus((55 + speed * 3.8) * (1 + (traffic?.approach ?? 0) / 343), level * 0.027);
      tyres(level * (0.026 + speed * 0.008), 426 + speed * 27);
      if (t > callsAt && open && !road && !g.boating && !g.onRoof && g.daylight !== 2) {
        const bird = c.createStereoPanner();
        bird.pan.value = Math.random() * 1.6 - 0.8;
        bird.connect(scene);
        const base = 1680 + Math.random() * 670;
        note(base, base * 1.32, 0.007, t, 0.18, bird);
        note(base * 1.18, base * 0.83, 0.005, t + 0.16, 0.24, bird);
        callsAt = t + 7 + Math.random() * 11;
      }
    }
    const engine = propulsion(g);
    motor(engine?.base ?? 71, engine?.lowGain ?? 0);
    harmonic(engine?.high ?? 144, engine?.highGain ?? 0);
    move(room.gain, tunnel ? 0.245 : 0, 0.11);
    const stream = Math.min(v / 80, 1);
    const breeze = g.flying
      ? 0.083 + 0.124 * stream + (g.falling ? 0.047 : 0)
      : tunnel
        ? 0.012
        : 0.024 + v * 0.0008;
    wind(breeze * (1 + 0.11 * Math.sin(0.82 * t)), g.flying ? 680 + stream * 620 : 490);
    const wave = 0.5 + 0.32 * Math.sin(0.86 * t) + 0.18 * Math.sin(1.64 * t);
    surf(coast * (0.095 + 0.155 * wave), 340 + wave * 445);
    rolling(
      road ? Math.min(0.104, v * 0.0031) : g.boating ? v * 0.01 : 0,
      g.boating ? 1550 : 620 + v * 21,
    );
    traction(
      g.driving ? 0.096 * g.drive.scrub + 0.045 * g.drive.brake : 0,
      1660 + g.drive.scrub * 690,
    );
  }
  return { tick, cue, silence };
}
