"use client";

import { Tooltip } from "@base-ui/react/tooltip";

/** A tooltip over a control. With no label, the control alone: its caption already says what the tooltip would. */
export function Tip({ label, children }: { label?: string; children: React.ReactElement }) {
  if (!label) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side="top" sideOffset={4} className="isolate z-50">
          <Tooltip.Popup
            data-slot="tooltip-content"
            className="z-50 inline-flex max-w-xs origin-(--transform-origin) items-center gap-1.5 text-xs data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            {label}
            <Tooltip.Arrow className="z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 bg-ink fill-ink data-[side=bottom]:top-1 data-[side=top]:-bottom-2.5" />
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
