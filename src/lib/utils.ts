export { cn } from "cn";

/** A count and its noun, which takes an s for any count but 1: "1 bar", "43 bars". */
export const counted = (n: number, noun: string, space = " ") => `${n}${space}${noun}${n === 1 ? "" : "s"}`;

/** Words with a capital first letter, as at the start of a sentence. */
export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** The words of a search, in lower case. */
export const queryWords = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** Runs a task when the page has nothing else to do: after it is drawn and its controls work. A browser that cannot
 * say so (Safari) runs it a little later. Gives the function that calls the task off. */
export function whenIdle(task: () => void) {
  if (typeof requestIdleCallback === "undefined") {
    const timer = setTimeout(task, 200);
    return () => clearTimeout(timer);
  }
  const id = requestIdleCallback(task, { timeout: 2000 });
  return () => cancelIdleCallback(id);
}

/** The box that scrolls an element: its nearest ancestor that scrolls up and down, or the page. */
export function scroller(el: HTMLElement) {
  let p = el.parentElement;
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  return p ?? document.documentElement;
}
