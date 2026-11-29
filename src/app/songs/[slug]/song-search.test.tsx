import { expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { SongSearch } from "./song-search";

const songLinks = () =>
  screen
    .getAllByRole("link")
    .filter((a) => a.dataset.slot === "song-nav-link")
    .map((a) => a.querySelector("span")?.textContent);

test("the drawer highlights the open song and filters the list by search", async () => {
  render(<SongSearch slug="on-broadway" />);
  expect(screen.getByRole("link", { name: "All songs" }).getAttribute("href")).toBe("/songs");
  fireEvent.click(screen.getByRole("button", { name: "Search songs" }));

  expect((await screen.findByRole("link", { name: /On Broadway/ })).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: /Still Into You/ }).getAttribute("aria-current")).toBeNull();

  fireEvent.change(screen.getByRole("searchbox", { name: "Search songs" }), { target: { value: "benson" } });
  expect(songLinks()).toEqual(["On Broadway"]);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  expect(screen.getByText("No songs match.")).toBeTruthy();
});
