// Firefox (Zen) with touch input sends an extra click when a quick next tap starts, while the finger is still down: a
// toggle then turns back at once. The click of a tap comes after its touch ends, so a click during a touch is dropped.
const touches = new Set<number>();

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      // A first finger, or a mouse or pen, starts afresh: a touch whose end was never seen cannot block clicks for good.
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
