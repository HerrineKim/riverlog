import type { ReactNode } from "react";

/**
 * A zero-result message with a way back. The button shows only while a search is narrowing the list;
 * `onClear` resets it and returns focus to the search box.
 */
export default function NoResults({
  children,
  searched,
  onClear,
  className = "",
}: {
  children: ReactNode;
  searched: boolean;
  onClear: () => void;
  className?: string;
}) {
  return (
    <div className={`text-center ${className}`}>
      <p className="text-muted">{children}</p>
      {searched && (
        <button
          type="button"
          onClick={onClear}
          className="mt-4 min-h-11 rounded-lg border border-line px-5 text-sm text-fg transition hover:border-accent hover:text-accent"
        >
          검색어 지우기
        </button>
      )}
    </div>
  );
}
