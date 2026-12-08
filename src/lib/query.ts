import { useSyncExternalStore } from "react";

const QUERY_CHANGE_EVENT = "querychange";

export function replaceQuery(params: URLSearchParams) {
  window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
  window.dispatchEvent(new Event(QUERY_CHANGE_EVENT));
}

const onQuery = (changed: () => void) => {
  window.addEventListener(QUERY_CHANGE_EVENT, changed);
  window.addEventListener("popstate", changed);
  return () => {
    window.removeEventListener(QUERY_CHANGE_EVENT, changed);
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
