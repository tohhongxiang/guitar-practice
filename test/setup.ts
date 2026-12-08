import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register({ url: "http://localhost/" });
Reflect.deleteProperty(globalThis, "OffscreenCanvas");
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
