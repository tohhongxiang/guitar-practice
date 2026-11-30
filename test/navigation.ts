export const route = { pathname: "/", search: "" };

export const navigation = {
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(route.search),
};
