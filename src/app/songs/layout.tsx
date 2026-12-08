import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Songs", template: "THX Guitar Practice - %s" } };

export default function Layout({ children }: LayoutProps<"/songs">) {
  return <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>;
}
