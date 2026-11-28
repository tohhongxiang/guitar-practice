import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";

export async function renderSettled(ui: ReactElement) {
  const result = render(ui);
  await act(async () => {});
  return result;
}
