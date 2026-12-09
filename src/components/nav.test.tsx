import { expect, test } from "bun:test";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { route } from "../../test/navigation";
import { Nav } from "./nav";

const current = () => screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("aria-current")] as const);

test("marks the page you are on, Songs while on a song, and the home link on the landing page", () => {
  route.pathname = "/scales";
  const { unmount } = render(<Nav />);
  expect(current()).toEqual([
    ["THX Guitar Practice", null],
    ["Chords", null],
    ["Scales", "page"],
    ["Improvise", null],
    ["Finder", null],
    ["Songs", null],
  ]);
  expect(screen.getByRole("link", { name: "Chord finder" })).toBeTruthy();
  unmount();

  route.pathname = "/songs/on-broadway";
  const { unmount: unmount2 } = render(<Nav />);
  expect(current()[5]).toEqual(["Songs", "true"]);
  unmount2();

  route.pathname = "/";
  render(<Nav />);
  expect(current()[0]).toEqual(["THX Guitar Practice", "page"]);
});

test("the theme button toggles dark mode and remembers it", () => {
  render(<Nav />);
  const toggle = screen.getByRole("button", { name: "Switch light or dark mode" });
  fireEvent.click(toggle);
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(localStorage.getItem("theme")).toBe("dark");
  fireEvent.click(toggle);
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem("theme")).toBe("light");
});

test("the phone menu names the page you are on and lists every page with its blurb; a link closes it", async () => {
  route.pathname = "/improvise";
  render(<Nav />);
  const menu = screen.getByRole("button", { name: "Menu: Improvise" });
  await act(async () => fireEvent.click(menu));
  const sheet = await screen.findByRole("dialog", { name: "Pages" });
  const links = [...sheet.querySelectorAll("a")];
  expect(links.map((a) => a.querySelector('[data-slot="nav-sheet-label"]')?.textContent)).toEqual([
    "Chords",
    "Scales",
    "Improvise",
    "Chord finder",
    "Songs",
  ]);
  expect(links[2].getAttribute("aria-current")).toBe("page");
  await act(async () => fireEvent.click(links[0]));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pages" })).toBeNull());
});
