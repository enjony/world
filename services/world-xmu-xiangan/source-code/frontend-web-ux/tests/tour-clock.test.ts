import { expect, test } from "bun:test";
import { TourClock } from "../tour-clock";

test("resume renders the paused position immediately and excludes time away", () => {
  const clock = new TourClock();
  clock.resume(100);
  expect(clock.advance(10600)).toBe(0.25);
  clock.resume(90000);
  expect(clock.advance(90000)).toBe(0.25);
  expect(clock.advance(89999)).toBe(0.25);
  expect(clock.advance(100500)).toBe(0.5);
});

test("tour finishes at the endpoint and resets for a new route", () => {
  const clock = new TourClock();
  clock.resume(500);
  expect(clock.advance(43000)).toBe(1);
  clock.reset();
  clock.resume(50000);
  expect(clock.advance(50000)).toBe(0);
});
