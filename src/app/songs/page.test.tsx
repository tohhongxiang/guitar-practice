import { expect, test } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SONGS } from "@/lib/library";
import { route } from "../../../test/navigation";
import SongsPage from "./page";

const titles = () => screen.queryAllByRole("link").map((a) => a.querySelector("span")?.textContent);
const byTitle = SONGS.map((s) => s.title).sort((a, b) => a.localeCompare(b));

test("lists every song by title, linking to its page with its tempo and length", () => {
  render(<SongsPage />);
  expect(titles()).toEqual(byTitle);
  const link = screen.getByRole("link", { name: /Still Into You/ });
  expect(link.getAttribute("href")).toBe("/songs/still-into-you");
  expect(link.textContent).toContain("bpm");
  expect(link.textContent).toContain("2 parts");
});

test("search narrows the list, highlights the match, and says when nothing matches", () => {
  render(<SongsPage />);
  const search = screen.getByRole("searchbox", { name: "Search by title or artist" });
  fireEvent.change(search, { target: { value: "paramore st" } });
  expect(titles()).toEqual(["Still Into You"]);
  expect([...document.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["St", "Paramore"]);
  // A phone shows a source only where the search matches it.
  const matched = () =>
    [...document.querySelectorAll("[data-slot=song-source]")].map((el) => el.hasAttribute("data-matched"));
  expect(matched().every((m) => !m)).toBe(true);
  fireEvent.change(search, { target: { value: "benson grade" } });
  expect(matched()).toEqual([true]);
  fireEvent.change(search, { target: { value: "zzz" } });
  expect(titles()).toEqual([]);
  expect(screen.getByText("No songs match “zzz”.")).toBeTruthy();
});

test("reads the search, tempo range and sort from the URL", () => {
  route.search = "?sort=fast";
  const { unmount } = render(<SongsPage />);
  expect(titles()[0]).toBe("Matasaburo"); // 200 bpm
  unmount();

  // Vincent spans 65–87 bpm, so it overlaps 80–130.
  route.search = "?bpm=80-130&sort=slow";
  const { unmount: unmount2 } = render(<SongsPage />);
  // Only these are checked, so adding a song doesn't break the test.
  const known = ["Vincent (Starry Starry Night)", "On Broadway", "Matasaburo"];
  expect(titles().filter((t) => known.includes(t!))).toEqual(["Vincent (Starry Starry Night)", "On Broadway"]);
  expect(screen.getByRole("button", { name: "Tempo: 80–130 bpm" })).toBeTruthy();
  expect(document.querySelector('[data-slot="count"]')?.textContent).toBe(
    `${titles().length} of ${SONGS.length} songs`,
  );
  unmount2();

  // A range of one tempo names it once.
  route.search = "?bpm=120-120";
  const { unmount: unmount3 } = render(<SongsPage />);
  expect(screen.getByRole("button", { name: "Tempo: 120 bpm" })).toBeTruthy();
  unmount3();

  route.search = "?q=paramore&bpm=junk&sort=nope";
  render(<SongsPage />);
  expect(titles()).toEqual(["Still Into You"]);
});

test("writes the filters to the URL, so a refresh keeps them", async () => {
  render(<SongsPage />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "into" } });
  await waitFor(() => expect(window.location.search).toBe("?q=into"));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  await waitFor(() => expect(window.location.search).toBe(""));
});

test("the X empties the search, and Clear filters resets search, tempo and sort", () => {
  route.search = "?q=zzz&bpm=80-130&sort=fast";
  render(<SongsPage />);
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("");
  fireEvent.click(screen.getByRole("button", { name: /Clear filters/ }));
  expect(titles()).toEqual(byTitle);
  expect(screen.queryByRole("button", { name: /Clear filters/ })).toBeNull();
});

test("focuses the search and selects its text, so typing replaces it", () => {
  route.search = "?q=paramore";
  render(<SongsPage />);
  const search = screen.getByRole<HTMLInputElement>("searchbox");
  expect(document.activeElement === search).toBe(true);
  expect([search.selectionStart, search.selectionEnd]).toEqual([0, "paramore".length]);
});

test("on a touch screen the search waits for a tap: the focus would open the keyboard over the list", () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = ((q: string) => ({ matches: q.includes("(pointer: coarse)") })) as unknown as typeof matchMedia;
  try {
    route.search = "?q=paramore";
    render(<SongsPage />);
    expect(document.activeElement === screen.getByRole("searchbox")).toBe(false);
  } finally {
    window.matchMedia = matchMedia;
  }
});
