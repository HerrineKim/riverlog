import type { InputHTMLAttributes } from "react";

export default function SearchField({
  label,
  placeholder,
  inputProps,
  className,
}: {
  label: string;
  placeholder: string;
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  className: string;
}) {
  return (
    <label className={`relative ${className}`}>
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        enterKeyHint="search"
        {...inputProps}
        placeholder={placeholder}
        className="w-full min-h-11 rounded-lg border border-control bg-bg-elev py-2 pr-4 pl-9 text-sm text-fg-strong pointer-coarse:text-base placeholder:text-muted focus:border-accent"
      />
    </label>
  );
}
