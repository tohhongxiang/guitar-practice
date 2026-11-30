import { SlidingPill } from "@/components/sliding-pill";
import { cn } from "@/lib/utils";

export function KeyGrid({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; wide?: boolean }[];
  onChange: (v: string) => void;
}) {
  return (
    <div role="group" aria-label={label} data-slot="segmented" className="relative grid md:grid-cols-3">
      <SlidingPill active={value} />
      {options.map((o) => (
        <button
          key={o.label}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          data-slot="segment"
          data-active={value === o.value || undefined}
          className={cn(
            "relative h-8 px-1 whitespace-nowrap transition-colors duration-150",
            o.wide && "col-span-full",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
