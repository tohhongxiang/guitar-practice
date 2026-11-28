export const route: { pathname: string; params: Record<string, string>; search: string } = {
  pathname: "/",
  params: {},
  search: "",
};

export const navigation = {
  usePathname: () => route.pathname,
  useParams: () => route.params,
  useSearchParams: () => new URLSearchParams(route.search),
};
