import type { Game } from "./game";
import type { soundscape } from "./soundscape";

// Open on the gesture stack for Safari. The scene graph and its sound
// buffers are only needed after the player explicitly enables audio.
export function audio(notify: (message: string) => void) {
  const button = document.querySelector<HTMLButtonElement>("#audio")!;
  if (!window.AudioContext) button.hidden = true;
  let ctx: AudioContext | undefined;
  let mixer: ReturnType<typeof soundscape> | undefined;
  function off() {
    const current = ctx;
    ctx = undefined;
    mixer = undefined;
    button.setAttribute("aria-pressed", "false");
    button.removeAttribute("aria-busy");
    if (current && current.state !== "closed") void current.close().catch(() => {});
  }
  function unavailable() {
    off();
    notify("音效暂时不可用，请稍后再试");
  }
  button.onclick = async () => {
    if (ctx) return off();
    try {
      const current = (ctx = new AudioContext());
      button.setAttribute("aria-pressed", "true");
      button.setAttribute("aria-busy", "true");
      try {
        const [module] = await Promise.all([import("./soundscape"), current.resume()]);
        if (ctx !== current) return;
        mixer = module.soundscape(current);
        button.removeAttribute("aria-busy");
      } catch {
        if (ctx === current) unavailable();
      }
    } catch {
      unavailable();
    }
  };
  document.addEventListener("visibilitychange", () => {
    const current = ctx;
    if (!current) return;
    mixer?.silence();
    const action = document.hidden ? current.suspend() : current.resume();
    void action.catch(() => {
      if (ctx === current) unavailable();
    });
  });
  const tick = (game: Game, paused: boolean) => mixer?.tick(game, paused);
  return Object.assign(tick, { cue: (notes: number[]) => mixer?.cue(notes) });
}
