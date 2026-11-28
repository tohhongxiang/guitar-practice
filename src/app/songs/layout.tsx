import type { Metadata } from "next";
import { SongSidebar } from "./[slug]/sidebar";

// The title is set here, not on the page. A plain title would drop the root
// layout's template for the song pages below, so this passes it on.
export const metadata: Metadata = { title: { default: "Songs", template: "THX Guitar Practice - %s" } };

export default function Layout({ children }: LayoutProps<"/songs">) {
  return (
    // The side list is here, above the song, so it keeps its search and scroll position from song to song.
    <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
      <SongSidebar />
      {children}
    </div>
  );
}
