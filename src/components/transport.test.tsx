import { expect, test } from "bun:test";
import { fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { useOpenControl, VolumeControl } from "./transport";
import { renderSettled } from "../../test/render";

function Harness({ start }: { start: number }) {
  const [value, setValue] = useState(start);
  return <VolumeControl label="Guitar" value={value} onChange={setValue} />;
}

test("mute drops the level to zero and unmute brings back the level it had", async () => {
  await renderSettled(<Harness start={0.4} />);
  fireEvent.click(screen.getByRole("button", { name: "Mute Guitar" }));
  expect(screen.getByLabelText("Guitar volume").getAttribute("aria-valuenow")).toBe("0");
  fireEvent.click(screen.getByRole("button", { name: "Unmute Guitar" }));
  expect(screen.getByLabelText("Guitar volume").getAttribute("aria-valuenow")).toBe("0.4");
});

test("unmuting something that started muted turns it fully up", async () => {
  await renderSettled(<Harness start={0} />);
  fireEvent.click(screen.getByRole("button", { name: "Unmute Guitar" }));
  expect(screen.getByLabelText("Guitar volume").getAttribute("aria-valuetext")).toBe("100%");
});

test("on a touch screen or a phone the volume button opens a sheet with the mute button and the slider", async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = ((q: string) => ({
    matches: q.includes("(hover: none)"),
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof matchMedia;
  try {
    await renderSettled(<Harness start={0.4} />);
    expect(document.querySelector("[aria-valuenow]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Guitar volume" }));
    expect(await screen.findByRole("dialog", { name: "Guitar volume" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Mute Guitar" }));
    const slider = screen.getAllByLabelText("Guitar volume").find((e) => e.hasAttribute("aria-valuenow"));
    expect(slider?.getAttribute("aria-valuenow")).toBe("0");
  } finally {
    window.matchMedia = matchMedia;
  }
});

function Row() {
  const controls = useOpenControl();
  return (
    <div {...controls.row}>
      <button type="button" {...controls.plain}>
        Restart
      </button>
      <VolumeControl label="Guitar" value={1} onChange={() => {}} {...controls.control("volume")} />
      <VolumeControl label="metronome" value={0} onChange={() => {}} {...controls.control("metronome")} />
    </div>
  );
}

test("a volume control stays open until the mouse reaches another control or leaves the row", async () => {
  await renderSettled(<Row />);
  const [guitar, metronome] = document.querySelectorAll<HTMLElement>("[data-slot=volume]");
  const open = () => [guitar, metronome].map((el) => el.hasAttribute("data-open"));
  const restart = screen.getByRole("button", { name: "Restart" });
  // React builds enter and leave from the "out" event of the element the mouse leaves.
  const move = (from: Element, to: Element) => {
    fireEvent.pointerOut(from, { pointerType: "mouse", relatedTarget: to });
    fireEvent.pointerOver(to, { pointerType: "mouse", relatedTarget: from });
  };
  move(document.body, guitar);
  expect(open()).toEqual([true, false]);
  move(guitar, metronome);
  expect(open()).toEqual([false, true]);
  move(metronome, restart);
  expect(open()).toEqual([false, false]);
  move(restart, metronome);
  move(metronome, document.body);
  expect(open()).toEqual([false, false]);
});
