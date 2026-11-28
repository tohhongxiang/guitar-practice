import { expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { SONGS } from "@/lib/songs";
import SongsPage from "./page";

const titles = () => screen.queryAllByRole("link").map((a) => a.querySelector("span span")?.textContent);

test("lists every song, linking to its page with its tempo and length", () => {
  render(<SongsPage />);
  expect(titles()).toEqual(SONGS.map((s) => s.title));
  const link = screen.getByRole("link", { name: /Still Into You/ });
  expect(link.getAttribute("href")).toBe("/songs/still-into-you");
  expect(link.textContent).toContain("bpm");
  expect(link.textContent).toContain("2 parts");
});

test("search narrows the list, and says when nothing matches", () => {
  render(<SongsPage />);
  const search = screen.getByRole("searchbox", { name: "Search by title or artist" });
  fireEvent.change(search, { target: { value: "paramore" } });
  expect(titles()).toEqual(["Still Into You"]);
  fireEvent.change(search, { target: { value: "zzz" } });
  expect(titles()).toEqual([]);
  expect(screen.getByText("No songs match “zzz”.")).toBeTruthy();
});
