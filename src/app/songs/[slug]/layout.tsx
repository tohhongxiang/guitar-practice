import { ViewTransition } from "react";

export default function SongLayout({ children }: LayoutProps<"/songs/[slug]">) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
