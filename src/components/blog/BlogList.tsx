"use client";

import { useMemo, useRef, useState } from "react";
import UrlStateSync from "@/components/UrlStateSync";
import useUrlState from "@/hooks/useUrlState";
import IntentLink from "@/components/IntentLink";
import { groupPostsByYear } from "@/lib/blog-list";

export type PostSummary = {
  slug: string;
  title: string;
  date: string;
  description: string;
  tags: string[];
  readingMinutes: number;
};

export type BlogTag = {
  tag: string;
  count: number;
};

function shortDate(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(5, 7)}.${iso.slice(8, 10)}` : "";
}

export default function BlogList({ posts, tags }: { posts: PostSummary[]; tags: BlogTag[] }) {
  const [query, setTag] = useUrlState("tag", "", "pushState");
  const selectedTag = tags.find(({ tag }) => tag.toLowerCase() === query.toLowerCase())?.tag ?? query;
  const [showAllTags, setShowAllTags] = useState(false);
  const allButton = useRef<HTMLButtonElement>(null);

  function resetFilter() {
    allButton.current?.focus();
    if (selectedTag) setTag("");
  }

  const filtered = useMemo(
    () => (selectedTag ? posts.filter((p) => p.tags.includes(selectedTag)) : posts),
    [posts, selectedTag],
  );

  const yearGroups = useMemo(() => groupPostsByYear(filtered), [filtered]);
  const primaryTags = useMemo(() => tags.filter((t) => t.count >= 2), [tags]);
  const visibleTags = useMemo(() => {
    if (showAllTags) return tags;
    if (selectedTag && !primaryTags.some((t) => t.tag === selectedTag)) {
      const active = tags.find((t) => t.tag === selectedTag);
      return active ? [...primaryTags, active] : primaryTags;
    }
    return primaryTags;
  }, [showAllTags, tags, primaryTags, selectedTag]);

  const extraCount = tags.length - visibleTags.length;

  return (
    <div>
      <UrlStateSync />
      <noscript><style>{`#blog-filters { display: none; }`}</style></noscript>
      {tags.length > 0 && (
        <nav id="blog-filters" aria-label="태그 필터" className="mt-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            ref={allButton}
            aria-pressed={!selectedTag}
            onClick={resetFilter}
            className={`min-h-9 min-w-11 rounded-full border px-3.5 text-xs font-medium transition pointer-coarse:min-h-11 ${
              !selectedTag
                ? "border-accent bg-accent-soft text-accent"
                : "border-line text-muted hover:border-accent hover:text-fg"
            }`}
          >
            전체
          </button>
          {visibleTags.map(({ tag, count }) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (active && !showAllTags && count < 2) resetFilter();
                  else setTag(active ? "" : tag);
                }}
                className={`min-h-9 min-w-11 rounded-full border px-3.5 text-xs transition pointer-coarse:min-h-11 ${
                  active
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-line text-muted hover:border-accent hover:text-fg"
                }`}
              >
                #{tag} <span className="tabular-nums">{count}</span>
              </button>
            );
          })}
          {(showAllTags || extraCount > 0) && (
            <button
              type="button"
              aria-expanded={showAllTags}
              onClick={() => setShowAllTags((v) => !v)}
              className="min-h-9 min-w-11 rounded-full px-3 text-xs text-muted transition pointer-coarse:min-h-11 hover:text-accent"
            >
              {showAllTags ? "접기" : `더 보기 +${extraCount}`}
            </button>
          )}
        </nav>
      )}

      <p role="status" aria-live="polite" className="mt-5 text-xs text-muted tabular-nums">
        {selectedTag ? `#${selectedTag} · ${filtered.length}편` : `총 ${filtered.length}편`}
      </p>

      {yearGroups.length > 0 ? (
        <div className="mt-6 space-y-10">
          {yearGroups.map((group) => (
            <section key={group.year} data-year={group.year} aria-labelledby={`year-${group.year}`}>
              <div className="flex items-baseline justify-between border-b border-line pb-2">
                <h2 id={`year-${group.year}`} className="text-sm font-semibold text-fg-strong tabular-nums">
                  {group.year}
                </h2>
                <span className="text-xs text-muted tabular-nums">{group.posts.length}편</span>
              </div>
              <ul className="divide-y divide-line">
                {group.posts.map((p) => (
                  <li key={p.slug}>
                    <IntentLink
                      href={`/blog/${p.slug}`}
                      className="group grid gap-y-1 py-3 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-x-6"
                    >
                      <div className="flex gap-2 text-xs text-muted tabular-nums sm:flex-col sm:gap-1">
                        <time dateTime={p.date}>{shortDate(p.date)}</time>
                        <span>{p.readingMinutes}분 읽기</span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-fg-strong transition group-hover:text-accent sm:text-lg">
                          {p.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>
                        {p.tags.length > 0 && (
                          <p className="mt-1 text-xs text-muted">{p.tags.map((tag) => `#${tag}`).join(" ")}</p>
                        )}
                      </div>
                    </IntentLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-12 rounded-2xl border border-line bg-bg-elev px-6 py-12 text-center">
          <p className="text-muted">선택한 태그에 맞는 글이 없어요.</p>
          <button
            type="button"
            onClick={resetFilter}
            className="mt-4 min-h-11 rounded-lg border border-line px-5 text-sm text-fg transition hover:border-accent hover:text-accent"
          >
            모든 글 보기
          </button>
        </div>
      )}
    </div>
  );
}
