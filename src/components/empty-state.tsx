import type { LucideIcon } from "lucide-react";

/** The message where a list has nothing to show, centred under a large icon, as the chord finder shows its "?". */
export function EmptyState({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div
      data-slot="empty"
      className="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center text-muted-foreground"
    >
      <Icon aria-hidden data-slot="empty-icon" className="size-12 stroke-[1.25] opacity-40" />
      {children}
    </div>
  );
}
