import { expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { route } from "../../../../test/navigation";
import { SongSidebar } from "./sidebar";

test("highlights the open song and filters the list by search", () => {
  route.params = { slug: "on-broadway" };
  render(<SongSidebar />);
  expect(screen.getByRole("link", { name: "On Broadway" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Still Into You" }).getAttribute("aria-current")).toBeNull();

  fireEvent.change(screen.getByRole("searchbox", { name: "Search songs" }), { target: { value: "benson" } });
  expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["On Broadway", "Songs"]);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  expect(screen.getByText("No songs match.")).toBeTruthy();
});
