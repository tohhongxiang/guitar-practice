import { expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { route } from "../../test/navigation";
import { Nav } from "./nav";

const current = () => screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("aria-current")] as const);

test("marks the page you are on, and Songs while on a song", () => {
  route.pathname = "/scales";
  const { unmount } = render(<Nav />);
  expect(current()).toEqual([
    ["Chords", null],
    ["Scales", "page"],
    ["Chord finder", null],
    ["Songs", null],
  ]);
  unmount();

  route.pathname = "/songs/on-broadway";
  render(<Nav />);
  expect(current()[3]).toEqual(["Songs", "true"]);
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
