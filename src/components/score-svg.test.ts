import { expect, test } from "bun:test";
import { pathBox } from "./score-svg";

test("the box of a path is the box of its lines and curves, not of their control points", () => {
  expect(pathBox("M1 2L5 2")).toEqual({ x0: 1, x1: 5, top: 2, bottom: 2 });
  // A curve up to its turn: three quarters of the way to its control points.
  expect(pathBox("M0 0C0 100,100 100,100 0")).toEqual({ x0: 0, x1: 100, top: 0, bottom: 75 });
  expect(pathBox("M0 0Q50 100,100 0")).toEqual({ x0: 0, x1: 100, top: 0, bottom: 50 });
  // A circle, as VexFlow's context writes it: two halves.
  expect(pathBox("M10 0 A10 10 0 0 0 -10 0 A10 10 0 0 0 10 0")).toEqual({ x0: -10, x1: 10, top: -10, bottom: 10 });
});

test("a path that draws nothing has no box", () => {
  expect(pathBox("")).toBeNull();
  expect(pathBox("M3 4")).toBeNull();
  expect(pathBox("M3 4Z")).toBeNull();
});
