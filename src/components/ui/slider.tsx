import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "@/lib/utils";

function Slider<Value extends number | readonly number[]>({
  className,
  min = 0,
  max = 100,
  label,
  valueText,
  ...props
}: SliderPrimitive.Root.Props<Value> & {
  /** One label, or one per thumb for a range. */
  label: string | readonly string[];
  valueText: (value: number) => string;
}) {
  const thumbs = typeof label === "string" ? [label] : label;
  return (
    <SliderPrimitive.Root
      className={cn("group/slider w-full", className)}
      data-slot="slider"
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full cursor-pointer touch-none items-center py-1.5 select-none data-disabled:opacity-50">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-1 w-full grow overflow-hidden rounded-full bg-current/20 select-none"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="h-full bg-current select-none group-hover/slider:bg-primary group-has-focus-visible/slider:bg-primary"
          />
        </SliderPrimitive.Track>
        {thumbs.map((l, i) => (
          <SliderPrimitive.Thumb
            key={l}
            index={i}
            data-slot="slider-thumb"
            getAriaLabel={() => l}
            getAriaValueText={(_, v) => valueText(v)}
            className="relative block size-3 shrink-0 rounded-full bg-current shadow-md ring-ring/50 select-none after:absolute after:-inset-2 focus-visible:ring-3 focus-visible:outline-hidden disabled:pointer-events-none"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
