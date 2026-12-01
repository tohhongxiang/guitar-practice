import type { LucideIcon } from "lucide-react";

/** The message where a list has nothing to show, centred under a large icon, as the chord finder shows its "?". A
 * search with no spaces in it breaks where it must. */
export function EmptyState({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div data-slot="empty" className="flex flex-col items-center justify-center px-4 py-16 text-center wrap-anywhere">
      <Icon aria-hidden data-slot="empty-icon" />
      {children}
    </div>
  );
}
