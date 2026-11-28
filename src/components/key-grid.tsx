import { cn } from "@/lib/utils";

export type Choice<T> = { value: T; label: string; wide?: boolean };

export function KeyGrid<T>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-3 gap-1.5">
      {options.map((o) => (
        <button
          key={o.label}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "h-9 rounded-lg border bg-card px-1 text-[13px] font-semibold whitespace-nowrap transition-colors hover:border-foreground/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            o.wide && "col-span-3",
            value === o.value && "border-foreground bg-foreground text-background hover:border-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
