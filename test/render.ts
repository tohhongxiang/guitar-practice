import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";

export async function renderSettled(ui: ReactElement) {
  const result = render(ui);
  await act(async () => {});
  return result;
}

/**
 * Runs `fn` in act, then waits out what it started after it: Base UI moves the focus in the next frame, and a tooltip
 * that loses the focus closes in a timeout. Left to run after the test, they update React outside of act.
 */
export const actSettled = (fn: () => unknown = () => {}) =>
  act(async () => {
    fn();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => setTimeout(resolve));
  });
