import { expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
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
    ["Finder", null],
    ["Songs", null],
  ]);
  // The running head shows the short name; a screen reader hears the full one.
  expect(screen.getByRole("link", { name: "Chord finder" })).toBeTruthy();
  unmount();

  route.pathname = "/songs/on-broadway";
  const { unmount: unmount2 } = render(<Nav />);
  expect(current()[4]).toEqual(["Songs", "true"]);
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
