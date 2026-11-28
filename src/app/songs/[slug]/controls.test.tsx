import { expect, test } from "bun:test";
import { fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { VersionSwitch, VolumeControl } from "./controls";
import { renderSettled } from "../../../../test/render";
import { SONGS } from "@/lib/songs";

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

test("versions link to each other, the default one at the song's own address", async () => {
  const studio = SONGS[0];
  const easy = { ...studio, version: "easy" };
  await renderSettled(<VersionSwitch versions={[studio, easy]} current={easy} />);
  expect(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
    ["studio", `/songs/${studio.slug}`],
    ["easy", `/songs/${studio.slug}/easy`],
  ]);
  expect(screen.getByRole("link", { name: "easy" }).getAttribute("aria-current")).toBe("page");
});

test("a song with one version has no switch", async () => {
  await renderSettled(<VersionSwitch versions={[SONGS[0]]} current={SONGS[0]} />);
  expect(screen.queryByRole("navigation")).toBeNull();
});
