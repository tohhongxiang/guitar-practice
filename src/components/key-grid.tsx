import { SlidingPill } from "@/components/sliding-pill";
import { cn } from "@/lib/utils";

type Choice<T> = { value: T; label: string; wide?: boolean };

export function KeyGrid<T>({
  label,
  value,
  options,
  onChange,
  className = "grid-cols-6 md:grid-cols-3",
}: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (v: T) => void;
  /** The columns of the grid. */
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="segmented"
      className={cn("relative grid gap-1 rounded-xl bg-muted/50 p-1", className)}
    >
      <SlidingPill active={value} className="rounded-lg bg-foreground" />
      {options.map((o) => (
        <button
          key={o.label}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          data-slot="segment"
          data-active={value === o.value || undefined}
          data-wide={o.wide || undefined}
          className={cn(
            "relative h-8 rounded-lg px-1 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            o.wide && "col-span-full",
            value === o.value && "text-background hover:bg-transparent",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
