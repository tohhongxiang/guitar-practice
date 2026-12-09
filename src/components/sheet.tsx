"use client";

import { Drawer } from "@base-ui/react/drawer";
import { useSyncExternalStore } from "react";

const phoneWidth = () => getComputedStyle(document.documentElement).getPropertyValue("--breakpoint-md");
let sheetQuery: string | undefined;
const sheetMedia = () => window.matchMedia((sheetQuery ??= `(hover: none), (width < ${phoneWidth()})`));
const subscribeSheet = (onChange: () => void) => {
  const mq = sheetMedia();
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
export const useSheet = () =>
  useSyncExternalStore(
    subscribeSheet,
    () => sheetMedia().matches,
    () => false,
  );

export function Sheet({
  trigger,
  title,
  children,
  onKeyDown,
  open,
  onOpenChange,
}: {
  trigger: React.ReactElement;
  title: string;
  children: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Trigger render={trigger} />
      <Drawer.Portal>
        <Drawer.Backdrop data-slot="drawer-backdrop" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          <Drawer.Popup
            data-slot="sheet"
            onKeyDown={onKeyDown}
            className="max-h-dvh w-full overflow-y-auto border-t px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)] data-swiping:select-none"
          >
            <Drawer.Content className="mx-auto flex w-full max-w-md flex-col gap-4">
              <div data-slot="sheet-handle" aria-hidden className="mx-auto h-1 w-10 rounded-full" />
              <Drawer.Title data-slot="sheet-title">{title}</Drawer.Title>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
