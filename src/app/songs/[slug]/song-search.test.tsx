import { expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CARDS } from "@/lib/library";
import { SongSearch } from "./song-search";

const songLinks = () =>
  screen
    .getAllByRole("link")
    .filter((a) => a.dataset.slot === "song-nav-link")
    .map((a) => a.querySelector("span")?.textContent);

test("the drawer highlights the open song and filters the list by search", async () => {
  render(<SongSearch slug="on-broadway" songs={CARDS} />);
  expect(screen.getByRole("link", { name: "All songs" }).getAttribute("href")).toBe("/songs");
  fireEvent.click(screen.getByRole("button", { name: "Search songs" }));

  expect((await screen.findByRole("link", { name: /On Broadway/ })).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: /Still Into You/ }).getAttribute("aria-current")).toBeNull();

  fireEvent.change(screen.getByRole("searchbox", { name: "Search songs" }), { target: { value: "benson" } });
  expect(songLinks()).toEqual(["On Broadway"]);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  expect(screen.getByText("No songs match.")).toBeTruthy();
});

test("the drawer focuses the search, selects the last query and highlights its matches", async () => {
  render(<SongSearch slug="on-broadway" songs={CARDS} />);
  fireEvent.click(screen.getByRole("button", { name: "Search songs" }));
  fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "benson" } });
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("searchbox")).toBeNull());

  fireEvent.click(screen.getByRole("button", { name: "Search songs" }));
  const search = await screen.findByRole<HTMLInputElement>("searchbox");
  expect(document.activeElement === search).toBe(true);
  expect([search.selectionStart, search.selectionEnd]).toEqual([0, "benson".length]);
  expect([...document.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["Benson"]);
});

test("the drawer shows a song's source only when the search matches it", async () => {
  render(<SongSearch slug="on-broadway" songs={CARDS} />);
  fireEvent.click(screen.getByRole("button", { name: "Search songs" }));
  const search = await screen.findByRole("searchbox");
  const artist = () =>
    screen.getByRole("link", { name: /On Broadway/ }).querySelector("[data-slot=song-nav-artist]")?.textContent;
  expect(artist()).toBe("George Benson");
  fireEvent.change(search, { target: { value: "benson" } });
  expect(artist()).toBe("George Benson");
  fireEvent.change(search, { target: { value: "broadway grade" } });
  expect(artist()).toBe("George Benson\u00a0· Rockschool Guitar Grade 3");
  expect([...document.querySelectorAll("mark")].map((m) => m.textContent)).toContain("Grade");
  // Matches side by side are one mark: the stroke of the marker has no seam.
  fireEvent.change(search, { target: { value: "o" } });
  expect([...document.querySelectorAll("mark")].map((m) => m.textContent)).toContain("oo");
});
