import { useEffect, useEffectEvent, useRef } from "react";

// Where every key is for what has the focus: text entry, and an open list, menu or dialog.
const TAKEN =
  "input:not([type=range]), textarea, select, [contenteditable], [role=listbox], [role=menu], [role=dialog]";

/** The keys of the speed, as on a video player, with or without Shift. */
export const speedKeys = (slower: () => void, faster: () => void) => ({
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
  // Whether the Tab key put the focus where it is, or a click did. The browser cannot be asked: at a key press,
  // Chrome says that every focus is from the keys (:focus-visible).
  const tabbed = useRef(false);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Tab") tabbed.current = true;
    // Ctrl+R and Alt+L are the browser's.
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const act = keys[e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key];
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!act || target?.closest(TAKEN)) return;
    if (tabbed.current) {
      // A control that the Tab key went to keeps its own keys: Space presses a button, and a select finds a name by
      // its letters.
      if (target?.matches(e.key === " " ? "button, summary" : "[role=combobox]")) return;
    }
    // A click left the focus on a control, and the key is not for that control. The control gives the focus up: with
    // it, the control would take the key as its own, and show the ring of a focus from the keys.
    else target?.blur();
    e.preventDefault();
    e.stopPropagation();
    act();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e);
    const pointer = () => {
      tabbed.current = false;
    };
    // In the capture phase: a key that acts here does not reach the control that has the focus.
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
}
