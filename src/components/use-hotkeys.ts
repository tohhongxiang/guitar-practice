import { useEffect, useEffectEvent } from "react";

const KEEPS_OWN_KEYS = "input:not([type=range]), [role=listbox], [role=dialog]";

const dropClickFocus = (target: HTMLElement | null) => target?.blur();
const closesOpenTip = (e: KeyboardEvent) => e.key === "Escape";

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
    if (!act || target?.closest(KEEPS_OWN_KEYS)) return;
    if (tabbed) {
      const own = e.key === " " ? "button" : /^\w$/.test(e.key) ? "[role=combobox]" : null;
      if (own && target?.matches(own)) return;
    } else dropClickFocus(target);
    e.preventDefault();
    if (!closesOpenTip(e)) e.stopImmediatePropagation();
    if (!e.repeat) act();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
}
