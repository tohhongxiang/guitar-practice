import { SongSidebar } from "./sidebar";

export default function SongLayout({ children }: LayoutProps<"/songs/[slug]">) {
  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <SongSidebar />
      {children}
    </div>
  );
}
