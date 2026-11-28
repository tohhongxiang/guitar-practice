import { ViewTransition } from "react";

// A template mounts again when the top-level page changes, so the old page exits and the new page enters.
// The animation is in globals.css (.page).
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
