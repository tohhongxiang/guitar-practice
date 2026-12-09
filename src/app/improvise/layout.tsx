import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Improvise" };

export default function Layout({ children }: LayoutProps<"/improvise">) {
  return <Suspense fallback={<div className="flex-1" />}>{children}</Suspense>;
}
