import { ViewTransition } from "react";

// This layout mounts again for each song, so only the song animates.
export default function SongLayout({ children }: LayoutProps<"/songs/[slug]">) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
