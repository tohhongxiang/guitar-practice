// The query of the URL, for the pages that keep what they show in it.
import { useSyncExternalStore } from "react";

// The event that tells the page of a new query: the browser has none for a URL written in place.
const QUERY = "querychange";

/** Writes the query of the URL in place, with no new entry in the history. An empty query leaves the path alone. */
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

/** The query of the URL. The server draws a page for every query, with none: the page is whole in the HTML, and the
 * browser reads the query when the page is live. With `useSearchParams`, Next leaves the page out of the HTML. */
export const useQuery = () =>
  new URLSearchParams(
    useSyncExternalStore(
      onQuery,
      () => window.location.search,
      () => "",
    ),
  );
