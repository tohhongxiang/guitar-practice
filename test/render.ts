import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";

export async function renderSettled(ui: ReactElement) {
  const result = render(ui);
  await act(async () => {});
  return result;
}

export const actSettled = (fn: () => unknown = () => {}) =>
  act(async () => {
    fn();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => setTimeout(resolve));
  });
