import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register({ url: "http://localhost/" });
// happy-dom has an OffscreenCanvas that measures nothing. Without one, the score is drawn on the page, not in a worker
// (score-engine.ts), with the canvas that test/score.tsx stubs.
Reflect.deleteProperty(globalThis, "OffscreenCanvas");
// happy-dom runs no animations: Base UI then waits out its fallback time on every close.
Object.assign(globalThis, { BASE_UI_ANIMATIONS_DISABLED: true });

const { afterEach, mock } = await import("bun:test");
const { cleanup } = await import("@testing-library/react");
const { navigation, route } = await import("./navigation");

mock.module("next/navigation", () => navigation);

afterEach(() => {
  cleanup();
  mock.restore();
  Object.assign(route, { pathname: "/", search: "" });
});
