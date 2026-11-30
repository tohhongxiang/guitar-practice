import type { Metadata } from "next";
import { Suspense } from "react";

// The page is a client component, so its title is set here.
export const metadata: Metadata = { title: "Scales" };

// The page reads the key and the scale from the URL, which a prerender does not know, so it renders in the browser.
export default function Layout({ children }: LayoutProps<"/scales">) {
  return <Suspense fallback={<div className="flex-1" />}>{children}</Suspense>;
}
