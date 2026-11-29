"use client";

import { useEffect } from "react";

// TEMPORARY: a switch between the candidate designs. Remove it when one design is chosen.
// The chosen design is the data-design attribute of <html>. The script in the root layout sets it before paint.
const DESIGNS = [
  { name: "paper", label: "Paper" },
  { name: "wild", label: "Wildcard" },
  { name: "book", label: "Book" },
];

function pick(name: string) {
  const root = document.documentElement;
  root.dataset.design = name;
  try {
    localStorage.design = name;
  } catch {}
}

function step(by: number) {
  const now = DESIGNS.findIndex((d) => d.name === document.documentElement.dataset.design);
  pick(DESIGNS[(now + by + DESIGNS.length) % DESIGNS.length].name);
}

function toggleDark() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.theme = dark ? "dark" : "light";
  } catch {}
}

export function DesignSwitch() {
  // [ and ] step through the designs, \ switches light and dark.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "[") step(-1);
      else if (e.key === "]") step(1);
      else if (e.key === "\\") toggleDark();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="design-switch" role="group" aria-label="Design (temporary)">
      {DESIGNS.map((d, i) => (
        <button key={d.name} type="button" data-pick={d.name} onClick={() => pick(d.name)}>
          <b>{i}</b>
          <span>{d.label}</span>
        </button>
      ))}
      <button type="button" onClick={toggleDark}>
        <b>◐</b>
        <span>Light / dark</span>
      </button>
      <small>[ ] \</small>
    </div>
  );
}
