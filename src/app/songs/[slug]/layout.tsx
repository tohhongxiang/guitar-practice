import { ViewTransition } from "react";

// This layout mounts again for each song, so only the song animates.
// The song list at the side is in the layout above, and stays as it is from song to song.
export default function SongLayout({ children }: LayoutProps<"/songs/[slug]">) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
