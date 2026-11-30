import { SearchIcon, XIcon } from "lucide-react";

export function SearchInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div data-slot="search" className="relative">
      <SearchIcon className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border pr-8 text-sm [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          data-slot="search-clear"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center transition-colors"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  );
}
