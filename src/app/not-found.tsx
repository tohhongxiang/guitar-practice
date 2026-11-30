import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto px-(--margin) pt-4 pb-10 md:pt-8">
      <h1 data-slot="page-title">Page not found</h1>
      <p data-slot="page-lede">
        This page is not in the songbook. Go to the{" "}
        <Link href="/" className="underline">
          title page
        </Link>{" "}
        or to{" "}
        <Link href="/songs" className="underline">
          all songs
        </Link>
        .
      </p>
    </main>
  );
}
