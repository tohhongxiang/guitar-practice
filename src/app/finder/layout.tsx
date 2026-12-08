import type { Metadata } from "next";

export const metadata: Metadata = { title: "Chord finder" };

export default function Layout({ children }: LayoutProps<"/finder">) {
  return children;
}
