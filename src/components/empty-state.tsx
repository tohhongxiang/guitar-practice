import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div data-slot="empty" className="flex flex-col items-center justify-center px-4 py-16 text-center wrap-anywhere">
      <Icon aria-hidden data-slot="empty-icon" />
      {children}
    </div>
  );
}
