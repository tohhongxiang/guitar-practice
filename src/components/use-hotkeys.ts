import { useEffect, useEffectEvent } from "react";

const TAKEN = "input:not([type=range]), [role=listbox], [role=dialog]";

let tabbed = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => (tabbed ||= e.key === "Tab"), true);
  window.addEventListener("pointerdown", () => (tabbed = false), true);
}

export function useHotkeys(keys: Record<string, (() => void) | false | null | undefined>) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const act = keys[e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key];
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!act || target?.closest(TAKEN)) return;
    if (tabbed) {
      const own = e.key === " " ? "button" : /^\w$/.test(e.key) ? "[role=combobox]" : null;
      if (own && target?.matches(own)) return;
    }
    // A click left the focus on a control, and the key is not for that control. The control gives the focus up: with
    // it, the control would take the key as its own, and show the ring of a focus from the keys.
    else target?.blur();
    e.preventDefault();
    if (e.key !== "Escape") e.stopImmediatePropagation();
    if (!e.repeat) act();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
}
