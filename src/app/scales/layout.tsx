import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Scales" };

export default function Layout({ children }: LayoutProps<"/scales">) {
  return <Suspense fallback={<div className="flex-1" />}>{children}</Suspense>;
}
