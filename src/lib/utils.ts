export { cn } from "cn";

export const counted = (n: number, noun: string, space = " ") => `${n}${space}${noun}${n === 1 ? "" : "s"}`;

export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const queryWords = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

export function whenIdle(task: () => void) {
  if (typeof requestIdleCallback === "undefined") {
    const timer = setTimeout(task, 200);
    return () => clearTimeout(timer);
  }
  const id = requestIdleCallback(task, { timeout: 2000 });
  return () => cancelIdleCallback(id);
}

export function scroller(el: HTMLElement) {
  let p = el.parentElement;
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  return p ?? document.documentElement;
}
