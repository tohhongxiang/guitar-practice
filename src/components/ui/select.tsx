"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** `group`: the heading the option stands under, in a list with headings. */
type Option = { value: string; label: string; group?: string };

const SCROLL_ARROW =
  "z-10 flex w-full cursor-default items-center justify-center bg-paper-slip py-1 [&_svg:not([class*='size-'])]:size-4";

/** The chosen option, as the trigger of a select shows it. A name too long for the trigger ends in an ellipsis. */
export function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value data-slot="select-value" className={cn("flex-1 truncate text-left", className)} {...props} />
  );
}

/** A select over a list of options. The other props go to its trigger. */
export function Select({
  options,
  value,
  onChange,
  align = "start",
  inTitle = false,
  className,
  children = <SelectValue />,
  ...trigger
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  /** The list opens under the select, from this end of it. */
  align?: "start" | "end";
  /** The select is a part of a title: the design writes its list in the hand of the title. */
  inTitle?: boolean;
  /** What the trigger shows: the chosen option, unless given. */
  children?: React.ReactNode;
} & Omit<SelectPrimitive.Trigger.Props, "value" | "onChange">) {
  return (
    <SelectPrimitive.Root items={options} value={value} onValueChange={(v) => v !== null && onChange(v)}>
      <SelectPrimitive.Trigger
        data-slot="select-trigger"
        className={cn(
          "flex w-fit items-center justify-between gap-1.5 border whitespace-nowrap transition-colors select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
          className,
        )}
        {...trigger}
      >
        {children}
        <SelectPrimitive.Icon className="flex">
          <ChevronDownIcon />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          data-slot="select-positioner"
          sideOffset={4}
          align={align}
          alignItemWithTrigger={false}
          className="isolate z-50"
        >
          <SelectPrimitive.Popup
            data-slot="select-content"
            data-title={inTitle || undefined}
            className="relative isolate z-50 max-h-(--available-height) origin-(--transform-origin) overflow-x-hidden overflow-y-auto duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            <SelectPrimitive.ScrollUpArrow className={cn(SCROLL_ARROW, "top-0")}>
              <ChevronUpIcon />
            </SelectPrimitive.ScrollUpArrow>
            <SelectPrimitive.List>
              {[...new Set(options.map((o) => o.group))].map((group) => {
                const items = options
                  .filter((o) => o.group === group)
                  .map((o) => (
                    <SelectPrimitive.Item
                      key={o.value}
                      value={o.value}
                      data-slot="select-item"
                      className="relative flex w-full items-center gap-1.5 pr-2 text-sm select-none"
                    >
                      <SelectPrimitive.ItemText
                        data-slot="select-item-text"
                        className="flex shrink-0 gap-2 whitespace-nowrap"
                      >
                        {o.label}
                      </SelectPrimitive.ItemText>
                    </SelectPrimitive.Item>
                  ));
                return group ? (
                  <SelectPrimitive.Group key={group} data-slot="select-group">
                    <SelectPrimitive.GroupLabel data-slot="select-label" className="text-xs">
                      {group}
                    </SelectPrimitive.GroupLabel>
                    {items}
                  </SelectPrimitive.Group>
                ) : (
                  items
                );
              })}
            </SelectPrimitive.List>
            <SelectPrimitive.ScrollDownArrow className={cn(SCROLL_ARROW, "bottom-0")}>
              <ChevronDownIcon />
            </SelectPrimitive.ScrollDownArrow>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
