import type { ReactNode } from "react";

/**
 * A zero-result message with a way back. The button shows only while a search or filter is narrowing the list;
 * `onClear` resets them and returns focus to the search box.
 */
export default function NoResults({
  children,
  searched,
  filtered = false,
  onClear,
  className = "",
}: {
  children: ReactNode;
  searched: boolean;
  filtered?: boolean;
  onClear: () => void;
  className?: string;
}) {
  return (
    <div className={`text-center ${className}`}>
      <p className="text-muted">{children}</p>
      {(searched || filtered) && (
        <button
          type="button"
          onClick={onClear}
          className="mt-4 min-h-11 rounded-lg border border-line px-5 text-sm text-fg transition hover:border-accent hover:text-accent"
        >
          {filtered ? "조건 모두 지우기" : "검색어 지우기"}
        </button>
      )}
    </div>
  );
}
