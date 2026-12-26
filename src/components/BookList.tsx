"use client";

import IntentLink from "@/components/IntentLink";
import { useMemo, useState, useSyncExternalStore } from "react";
import BookCover from "@/components/BookCover";
import NoResults from "@/components/NoResults";
import SearchField from "@/components/SearchField";
import useSearchOnEnter from "@/hooks/useSearchOnEnter";
import useUrlState from "@/hooks/useUrlState";
import { BOOK_STATUS_LABEL, BOOK_STATUSES, type BookStatus } from "@/lib/book-categories";

export type BookRow = {
  slug: string;
  title: string;
  author: string;
  category: string;
  status: BookStatus;
  rating?: number;
  finished?: string;
  cover?: string;
  hasReview: boolean;
};

const STATUS: { key: "all" | BookStatus; label: string }[] = [{ key: "all", label: "전체" }, ...BOOK_STATUSES.map((key) => ({ key, label: BOOK_STATUS_LABEL[key] }))];
const STATUS_STYLE: Record<BookStatus, string> = {
  reading: "bg-accent-soft text-accent",
  read: "border border-line text-fg",
  want: "text-muted",
};
// A long shelf still pages; the want-to-read catalog is a separate page
const PAGE = 60;
type View = "gallery" | "list";
const VIEW_KEY = "riverlog:books-view";
// The chosen view is a per-browser convenience; storage may be unavailable
function storedView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "gallery";
  } catch {
    return "gallery";
  }
}
const noSubscribe = () => () => {};

export default function BookList({ books, statuses = BOOK_STATUSES }: { books: BookRow[]; statuses?: readonly BookStatus[] }) {
  // Filters live in the URL, so a filtered shelf can be shared or bookmarked
  const [status, setStatus] = useUrlState("status", "all");
  const allowed = new Set<string>(statuses);
  // An old ?status=want link on the shelf no longer matches a chip; show the whole shelf instead
  const activeStatus = status === "all" || allowed.has(status) ? status : "all";
  const [category, setCategory] = useUrlState("category", "all");
  const [reviewed, setReviewed] = useUrlState("review", "");
  const onlyReviewed = reviewed === "1";
  const [limit, setLimit] = useState(PAGE);
  const stored = useSyncExternalStore(noSubscribe, storedView, () => "gallery" as View);
  const [chosen, setChosen] = useState<View>();
  const view = chosen ?? stored;
  const changeView = (v: View) => {
    setChosen(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };
  const { query, draft, inputProps, clear, focus } = useSearchOnEnter("q", () => setLimit(PAGE));
  const q = query.toLowerCase();
  // Any filter change starts the list over from the top
  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setLimit(PAGE);
  };
  const filtered = activeStatus !== "all" || category !== "all" || onlyReviewed;
  const clearAll = () => {
    setStatus("all");
    setCategory("all");
    setReviewed("");
    clear();
    setLimit(PAGE);
    focus();
  };
  const noResults = (
    <NoResults className="py-12" searched={!!query} filtered={filtered} onClear={clearAll}>
      조건에 맞는 책이 없어요.
    </NoResults>
  );

  const categories = useMemo(() => [...new Set(books.map((b) => b.category))].sort((a, b) => a.localeCompare(b, "ko")), [books]);
  const count = (k: string) => (k === "all" ? books.length : books.filter((b) => b.status === k).length);
  const shown = books.filter(
    (b) =>
      (activeStatus === "all" || b.status === activeStatus) &&
      (category === "all" || b.category === category) &&
      (!onlyReviewed || b.hasReview) &&
      (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)),
  );

  return (
    <div>
      <SearchField label="책 검색" placeholder="제목이나 저자로 찾기…" inputProps={inputProps} className="mb-4 block" />
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="읽기 상태" className="flex flex-wrap gap-2">
          {STATUS.filter((s) => s.key === "all" || allowed.has(s.key)).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => filter(setStatus)(s.key)}
              aria-pressed={activeStatus === s.key}
              className={`min-h-11 rounded-full px-3.5 text-sm transition ${
                activeStatus === s.key ? "bg-accent font-medium text-accent-ink" : "border border-line text-muted hover:text-fg-strong"
              }`}
            >
              {s.label} <span className="tabular-nums">{count(s.key)}</span>
            </button>
          ))}
        </div>
        <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={onlyReviewed} onChange={(e) => filter(setReviewed)(e.target.checked ? "1" : "")} className="accent-[var(--accent)]" />
          독후감 있는 책만
        </label>
      </div>
      <div role="group" aria-label="분류" className="mt-3 flex flex-wrap gap-1.5">
        {["all", ...categories].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => filter(setCategory)(c)}
            aria-pressed={category === c}
            className={`rounded-md px-2.5 py-1 text-xs transition pointer-coarse:min-h-11 ${
              category === c ? "bg-bg-elev text-fg-strong ring-1 ring-line" : "text-muted hover:text-fg"
            }`}
          >
            {c === "all" ? "모든 분류" : c}
          </button>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-xs text-muted tabular-nums" aria-live="polite">
          {shown.length}권
          {draft.trim() && draft.trim() !== query && <span className="ml-1.5 text-accent">· Enter로 검색</span>}
        </p>
        <div role="group" aria-label="보기 방식" className="flex rounded-full border border-line p-0.5 text-xs">
          {(
            [
              ["gallery", "갤러리"],
              ["list", "목록"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => changeView(v)}
              aria-pressed={view === v}
              className={`min-h-11 rounded-full px-3.5 transition ${view === v ? "bg-accent font-medium text-accent-ink" : "text-muted hover:text-fg-strong"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {view === "gallery" ? (
        <ul className="mt-4 grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 md:grid-cols-5">
          {shown.slice(0, limit).map((b) => (
            <li key={b.slug}>
              <IntentLink href={`/books/${b.slug}`} className="group block">
                <BookCover title={b.title} author={b.author} cover={b.cover} className="w-full transition group-hover:-translate-y-0.5 group-hover:shadow-md" />
                <p className="mt-2 line-clamp-2 text-sm leading-snug font-medium text-fg-strong group-hover:text-accent">{b.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                  <span className={`rounded-full px-1.5 py-px whitespace-nowrap ${STATUS_STYLE[b.status]}`}>{BOOK_STATUS_LABEL[b.status]}</span>
                  {b.hasReview && (
                    <span className="text-accent" title="독후감 있음">
                      <span aria-hidden>✎</span>
                      <span className="sr-only">독후감 있음</span>
                    </span>
                  )}
                </p>
              </IntentLink>
            </li>
          ))}
          {shown.length === 0 && <li className="col-span-full">{noResults}</li>}
        </ul>
      ) : (
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {shown.slice(0, limit).map((b) => (
            <li key={b.slug}>
              <IntentLink href={`/books/${b.slug}`} className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_9rem_6rem_5.5rem]">
                <BookCover title={b.title} cover={b.cover} className="w-10 [&_p]:hidden" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-fg-strong group-hover:text-accent">
                    {b.title}
                    {b.hasReview && (
                      <span className="ml-2 align-middle text-xs font-normal text-accent" title="독후감 있음">
                        <span aria-hidden>✎</span> 독후감
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm text-muted">{b.author || "저자 정보 없음"}</p>
                </div>
                <span className="hidden truncate text-sm text-muted sm:block">{b.category}</span>
                <span role="img" className="hidden text-sm tracking-tight text-accent sm:block" aria-label={b.rating ? `별점 5점 중 ${b.rating}점` : "별점 없음"}>
                  {b.rating ? "★".repeat(b.rating) + "☆".repeat(5 - b.rating) : <span className="text-muted">-</span>}
                </span>
                <span className={`justify-self-end rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap ${STATUS_STYLE[b.status]}`}>
                  {BOOK_STATUS_LABEL[b.status]}
                </span>
              </IntentLink>
            </li>
          ))}
          {shown.length === 0 && <li>{noResults}</li>}
        </ul>
      )}
      {shown.length > limit && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE * 2)}
            className="min-h-11 rounded-lg border border-line px-5 text-sm text-fg transition hover:border-accent hover:text-accent"
          >
            더 보기 <span className="text-muted tabular-nums">({shown.length - limit}권 남음)</span>
          </button>
        </div>
      )}
    </div>
  );
}
