import { useSyncExternalStore } from "react";

const QUERY = "querychange";

export function replaceQuery(params: URLSearchParams) {
  window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
  window.dispatchEvent(new Event(QUERY));
}

const onQuery = (changed: () => void) => {
  window.addEventListener(QUERY, changed);
  window.addEventListener("popstate", changed);
  return () => {
    window.removeEventListener(QUERY, changed);
    window.removeEventListener("popstate", changed);
  };
};

export const useQuery = () =>
  new URLSearchParams(
    useSyncExternalStore(
      onQuery,
      () => window.location.search,
      () => "",
    ),
  );
