export const route = { pathname: "/", search: "" };

export const navigation = {
  usePathname: () => route.pathname,
  useRouter: () => ({ prefetch: () => {} }),
  useSearchParams: () => new URLSearchParams(route.search),
};
