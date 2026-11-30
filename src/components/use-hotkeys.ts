import { useEffect, useEffectEvent, useRef } from "react";

// Where a key is for what has the focus: text entry, a select or a menu with type-ahead, and a dialog over the page.
const TAKEN =
  "input:not([type=range]), textarea, select, [contenteditable], [role=combobox], [role=listbox], [role=menu], [role=dialog]";

/**
 * Keys that act on the page from anywhere on it. A key is named as `aria-keyshortcuts` names it: "Space", "R",
 * "Escape". A key with no action is free.
 */
export function useHotkeys(keys: Record<string, (() => void) | false | null | undefined>) {
  // Whether the keys put the focus where it is. It is asked when the focus moves: at a key press, Chrome says that
  // every focus is from the keys.
  const tabbed = useRef(false);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // A popup that took Escape to close has prevented the default. Ctrl+R and Alt+L are the browser's.
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const act = keys[e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key];
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!act || target?.closest(TAKEN)) return;
    if (e.key === " " && target?.matches("button, summary")) {
      // Space presses the button that the Tab key went to.
      if (tabbed.current) return;
      // A click left the focus on this button. Without the focus, the button does not take the Space as a press.
      target.blur();
    }
    e.preventDefault();
    act();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    const focus = (e: FocusEvent) => {
      tabbed.current = e.target instanceof Element && e.target.matches(":focus-visible");
    };
    window.addEventListener("keydown", listen);
    window.addEventListener("focusin", focus);
    return () => {
      window.removeEventListener("keydown", listen);
      window.removeEventListener("focusin", focus);
    };
  }, []);
}
