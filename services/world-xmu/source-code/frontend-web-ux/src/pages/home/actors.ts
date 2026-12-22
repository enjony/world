import { protagonist } from "./hero";
import { coachwork } from "./vehicle";
import { terrainHeight, slopeAlong } from "./relief";
import { elevation } from "./geography";
import { surfaceHeight } from "./paving";
import { contact } from "./details";
import { createSportWheels } from "./sport-wheels";
import { addEnergyPlates } from "./sport-plate";
import * as T from "three";
import type { Game } from "./game";

function sportsCar(scene: T.Scene) {
  const car = new T.Group();
  car.name = "Electric sports coupe";
  scene.add(car);
  contact(car, 4.08, 6.66);
  // The tyres, contact shadow and suspension hardpoints stay on the road.
  const body = new T.Group();
  body.name = "Sprung chassis";
  car.add(body);
  const stopLights = coachwork(body);
  addEnergyPlates(body);
  const turnWheels = createSportWheels(car);
  let previousSpeed = 0;
  return (g: Game, hide: boolean) => {
    car.visible = !hide;
    const { x, z, yaw } = g.car;
    car.position.set(x, standingHeight(x, z), z);
    car.rotation.set(
      Math.atan(slopeAlong(x, z, yaw)),
      -yaw,
      Math.atan(slopeAlong(x, z, yaw + Math.PI / 2)),
      "YXZ",
    );
    // Game.wheel is expressed in radians for the original 38 cm effective radius.
    body.rotation.set(g.drive.pitch, 0, g.drive.roll);
    turnWheels(g.wheel * (0.38 / 0.37), g.steer);
    const speed = g.driving ? Math.abs(g.speed) : 0;
    stopLights(g.driving && (speed === 0 || speed < previousSpeed));
    previousSpeed = speed;
  };
}

function standingHeight(x: number, z: number) {
  const ground = terrainHeight(x, z);
  return ground + (elevation(x, z, ground) || surfaceHeight(x, z));
}
export function actors(
  scene: T.Scene,
  updateStudent: Awaited<ReturnType<typeof protagonist>>,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
) {
  const canvas = renderer.domElement;
  const updateCar = sportsCar(scene);
  let beam: Awaited<ReturnType<typeof import("./headlamps").headlamps>> | undefined;
  let pending = false;
  let retryAt = 0;
  return (game: Game, t: number, hide: boolean) => {
    updateStudent(game, t, hide);
    updateCar(game, hide);
    const lit =
      !hide &&
      game.passengerY === undefined &&
      !game.flying &&
      (game.driving || game.biking) &&
      (game.daylight === 1 || game.daylight === 2 || game.underground);
    if (lit && !beam && !pending && t >= retryAt) {
      pending = true;
      void import("./headlamps")
        .then(({ headlamps }) => headlamps(scene, renderer, camera))
        .then((update) => {
          beam = update;
        })
        .catch((err) => {
          retryAt = t + 15;
          console.warn("Headlights unavailable", err);
        })
        .finally(() => {
          pending = false;
        });
    }
    const ready = beam?.(game, lit);
    const state = !lit ? "off" : ready ? "low" : pending ? "loading" : "error";
    if (canvas.dataset.headlights !== state) canvas.dataset.headlights = state;
  };
}
