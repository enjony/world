import type { Game } from "./game";
import type { Kerb, Route } from "./transit-path";
import { platforms, type PlatformId } from "./transit-stops";
import "./ride-stops.css";

export type ShowTickets = (stop: PlatformId, line?: string) => void;
export function platformButton(
  game: Game,
  stops: Map<PlatformId, Kerb>,
  routes: Route[],
  pick: ShowTickets,
) {
  const eligible = new Set<PlatformId>();
  for (const r of routes)
    if (r.line.service !== "限行绕行")
      for (const [i, call] of r.calls.entries())
        if (r.loop || i + 1 < r.calls.length) eligible.add(call.id);
  const button = document.createElement("button");
  button.id = "hail";
  button.hidden = true;
  button.setAttribute("aria-haspopup", "dialog");
  document.getElementById("hud")!.append(button);
  let selected: PlatformId | undefined;
  button.onclick = () => {
    if (selected) pick(selected);
  };
  let next = -1;
  return () => {
    if (performance.now() < next) return;
    next = performance.now() + 155;
    let id: PlatformId | undefined;
    if (
      !game.biking &&
      !game.boating &&
      !game.flying &&
      !game.driving &&
      !game.onRoof &&
      !game.underground &&
      game.passengerY === undefined &&
      !document.body.dataset.trial
    ) {
      let best = 6.4;
      for (const stop of stops.values()) {
        const d = Math.hypot(game.player.x - stop.x, game.player.z - stop.z);
        if (d >= best || Math.abs(game.height - stop.y) > 2.1 || !eligible.has(stop.id)) continue;
        best = d;
        id = stop.id;
      }
    }
    if (selected === id) return;
    selected = id;
    button.hidden = !id;
    if (id) button.textContent = platforms[id][0] + " · 乘车";
  };
}
