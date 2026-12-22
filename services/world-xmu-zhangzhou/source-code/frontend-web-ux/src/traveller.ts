import egret from "./assets/egret.glb?url&chunks";
import lanyu from "./assets/lanyu.glb?url&chunks";
import { resources } from "./resources";
import { playerModel } from "./player";
import type { Suit } from "./perspective";

export async function loadSuit(suit: Suit) {
  return playerModel(await resources.read(suit === "egret" ? egret : lanyu));
}
