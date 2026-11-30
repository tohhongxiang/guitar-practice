import { useEffect, useEffectEvent } from "react";

// Where every key is for what has the focus: the fields, and an open list or dialog.
const TAKEN = "input:not([type=range]), [role=listbox], [role=dialog]";

// Whether the Tab key put the focus where it is, or a click did: one fact for the page. The browser cannot be asked:
// at a key press, Chrome says that every focus is from the keys (:focus-visible).
let tabbed = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => (tabbed ||= e.key === "Tab"), true);
  window.addEventListener("pointerdown", () => (tabbed = false), true);
}

/** The keys of the speed, as on a video player, with or without Shift. */
export const speedKeys = (slower: () => void, faster: () => void): Record<string, () => void> => ({
  "<": slower,
  ",": slower,
  ">": faster,
  ".": faster,
});

/**
 * Keys that act on the page from anywhere on it. A key is named as `aria-keyshortcuts` names it: "Space", "R",
 * "Escape". A key with no action is free.
 */
export function useHotkeys(keys: Record<string, (() => void) | false | null | undefined>) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // Ctrl+R and Alt+L are the browser's.
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const act = keys[e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key];
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!act || target?.closest(TAKEN)) return;
    if (tabbed) {
      // A control that the Tab key went to keeps its own keys: Space presses a button, and a select finds a name by
      // its letters. The other keys of the page act there too.
      const own = e.key === " " ? "button" : /^\w$/.test(e.key) ? "[role=combobox]" : null;
      if (own && target?.matches(own)) return;
    }
    // A click left the focus on a control, and the key is not for that control. The control gives the focus up: with
    // it, the control would take the key as its own, and show the ring of a focus from the keys.
    else target?.blur();
    e.preventDefault();
    // The key acts once: no other listener takes it, nor the control that had the focus. Escape goes on, to close a
    // tip that is open.
    if (e.key !== "Escape") e.stopImmediatePropagation();
    // A held key acts once. Its repeats are still taken from the page: a held Space does not scroll it.
    if (!e.repeat) act();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e);
    // In the capture phase: before the control that has the focus.
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
}
