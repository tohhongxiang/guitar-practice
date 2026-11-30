export { cn } from "cn";

/** Writes the query of the URL in place, with no new entry in the history. An empty query leaves the path alone. */
export const replaceQuery = (params: URLSearchParams) =>
  window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
