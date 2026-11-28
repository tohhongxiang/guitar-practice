import type { Metadata } from "next";

// The page is a client component, so its title is set here.
export const metadata: Metadata = { title: "Chords" };

export default function Layout({ children }: LayoutProps<"/chords">) {
  return children;
}
