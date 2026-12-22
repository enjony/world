import { bank, sample } from "./geography";

// Shared eight-metre frontage and rear house for the walking and aerial views.
export function lanePanel(u: number, side: number) {
  const front = (z: number) => (side === 1 ? bank(z).road + 15.56 : bank(z).west - 18.49);
  const x = front(u),
    a = front(u + 8);
  const id = Math.round(u * 4 + side + 6000);
  const rear = {
    x: (x + a) / 2 + side * (6.7 + sample(id) * 2.31),
    z: u + 4,
    angle: Math.atan2(8, a - x),
    width: 7.37,
    depth: 7,
    height: 3.64 + Math.floor(sample(id + 116) * 2.35) * 2.7 + 0.586 * sample(id),
    id,
  };
  return { x, a, id, rear };
}
