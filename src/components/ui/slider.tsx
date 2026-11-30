import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "@/lib/utils";

// The design draws the rule and the notehead of a slider (controls.css).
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
  const keys = props["aria-keyshortcuts"];
  return (
    <SliderPrimitive.Root
      className={cn("w-full", className)}
      data-slot="slider"
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex cursor-pointer touch-none items-center py-1.5 select-none">
        <SliderPrimitive.Track data-slot="slider-track" className="grow">
          <SliderPrimitive.Indicator data-slot="slider-range" />
        </SliderPrimitive.Track>
        {thumbs.map((l, i) => (
          <SliderPrimitive.Thumb
            key={l}
            index={i}
            data-slot="slider-thumb"
            getAriaLabel={() => l}
            getAriaValueText={(_, v) => valueText(v)}
            // The keys of a slider are also on its input, which has the focus: the thumb passes on only a few names.
            inputRef={(input) => {
              if (keys) input?.setAttribute("aria-keyshortcuts", keys);
            }}
            className="shrink-0 rounded-full after:absolute"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
