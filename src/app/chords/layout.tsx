import type { Metadata } from "next";

export const metadata: Metadata = { title: "Chords" };

export default function Layout({ children }: LayoutProps<"/chords">) {
  return children;
}
