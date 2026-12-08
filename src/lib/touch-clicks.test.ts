import { expect, mock, test } from "bun:test";
import "./touch-clicks";

const touch = (type: string, el: Element, pointerId = 1) =>
  el.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerType: "touch", pointerId, isPrimary: pointerId === 1 }),
  );

test("a click while a touch is down is dropped; the click of the tap, after it ends, goes through", () => {
  const button = document.body.appendChild(document.createElement("button"));
  const onClick = mock(() => {});
  button.addEventListener("click", onClick);

  touch("pointerdown", button);
  button.click();
  expect(onClick).toHaveBeenCalledTimes(0);
  touch("pointerup", button);
  button.click();
  expect(onClick).toHaveBeenCalledTimes(1);

  touch("pointerdown", button);
  button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse", isPrimary: true }));
  button.click();
  expect(onClick).toHaveBeenCalledTimes(2);
  button.remove();
});
