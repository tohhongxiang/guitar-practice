import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { LoaderIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

// The layout of each size. The design draws the look of a variant and a size by the data attributes (controls.css).
const SIZES = {
  default: "h-8 gap-1.5 px-2.5 text-sm",
  xs: "gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
  sm: "gap-1 [&_svg:not([class*='size-'])]:size-3.5",
  icon: "size-8 text-sm",
};

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & { variant?: "default" | "outline" | "secondary" | "ghost"; size?: keyof typeof SIZES }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-transparent bg-clip-padding whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out select-none focus-visible:border-ring active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

/** A round tool: an icon with a name for a screen reader. "icon-button" is a hook for the design (transport.css), which
 * draws the button and shows `caption` as a word under it. */
function IconButton({
  label,
  caption,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { label: string; caption?: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      data-caption={caption}
      className={cn("icon-button size-10", className)}
      {...props}
    />
  );
}

/** The round play and pause button. It shows the count-in number or a spinner in place of the icon. */
function PlayButton({
  playing,
  loading = false,
  count = null,
  tip,
  "aria-keyshortcuts": keys,
  disabled = false,
  className,
  onClick,
  ref,
}: {
  playing: boolean;
  loading?: boolean;
  count?: number | null;
  /** The tooltip while it is stopped. None where the word under the button says "Play". */
  tip?: string;
  "aria-keyshortcuts"?: string;
  disabled?: boolean;
  className?: string;
  onClick: () => void;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <Tip label={playing ? "Pause" : tip}>
      <Button
        ref={ref}
        aria-label={playing ? "Pause" : "Play"}
        aria-keyshortcuts={keys}
        onClick={onClick}
        disabled={disabled}
        data-slot="play-button"
        className={cn("size-12 hover:scale-105 active:scale-95 [&_svg:not([class*='size-'])]:size-5", className)}
      >
        {count ? (
          <span className="text-lg font-bold tabular-nums">{count}</span>
        ) : loading ? (
          <LoaderIcon className="animate-spin" />
        ) : playing ? (
          <PauseIcon className="fill-current" />
        ) : (
          <PlayIcon className="translate-x-px fill-current" />
        )}
      </Button>
    </Tip>
  );
}

export { Button, IconButton, PlayButton };
