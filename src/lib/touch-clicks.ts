const touches = new Set<number>();

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.isPrimary || e.pointerType !== "touch") touches.clear();
      if (e.pointerType === "touch") touches.add(e.pointerId);
    },
    true,
  );
  for (const type of ["pointerup", "pointercancel"] as const)
    window.addEventListener(type, (e) => touches.delete(e.pointerId), true);
  window.addEventListener(
    "click",
    (e) => {
      if (!touches.size) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}
