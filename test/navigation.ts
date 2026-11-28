export const route: { pathname: string; params: Record<string, string> } = { pathname: "/", params: {} };

export const navigation = {
  usePathname: () => route.pathname,
  useParams: () => route.params,
};
