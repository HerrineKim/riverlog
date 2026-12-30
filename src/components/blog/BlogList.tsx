"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import IntentLink from "@/components/IntentLink";
import { groupPostsByYear } from "@/lib/blog-list";

export type PostSummary = {
  slug: string;
  title: string;
  date: string;
  description: string;
  tags: string[];
};

export type BlogTag = {
  tag: string;
  count: number;
};

const TAG_EVENT = "riverlog:blog-tag";

function shortDate(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(5, 7)}.${iso.slice(8, 10)}` : "—";
}

function subscribeTag(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener(TAG_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener(TAG_EVENT, onStoreChange);
  };
}

function getTagSnapshot(): string | null {
  return new URLSearchParams(window.location.search).get("tag") || null;
}

function getServerTagSnapshot(): string | null {
  return null;
}

export default function BlogList({ posts, tags }: { posts: PostSummary[]; tags: BlogTag[] }) {
  const selectedTag = useSyncExternalStore(subscribeTag, getTagSnapshot, getServerTagSnapshot);
  const [showAllTags, setShowAllTags] = useState(false);

  const selectTag = useCallback((tag: string | null) => {
    const next = tag === selectedTag ? null : tag;
    const url = next ? `/blog?tag=${encodeURIComponent(next)}` : "/blog";
    window.history.pushState(null, "", url);
    window.dispatchEvent(new Event(TAG_EVENT));
  }, [selectedTag]);

  const filtered = useMemo(
    () => (selectedTag ? posts.filter((p) => p.tags.includes(selectedTag)) : posts),
    [posts, selectedTag],
  );

  const yearGroups = useMemo(() => groupPostsByYear(filtered), [filtered]);
  const primaryTags = useMemo(() => tags.filter((t) => t.count >= 2), [tags]);
  const extraCount = tags.length - primaryTags.length;
  const visibleTags = useMemo(() => {
    if (showAllTags) return tags;
    if (selectedTag && !primaryTags.some((t) => t.tag === selectedTag)) {
      const active = tags.find((t) => t.tag === selectedTag);
      return active ? [...primaryTags, active] : primaryTags;
    }
    return primaryTags;
  }, [showAllTags, tags, primaryTags, selectedTag]);

  return (
    <div>
      {tags.length > 0 && (
        <nav aria-label="태그 필터" className="mt-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={selectedTag === null}
            onClick={() => selectTag(null)}
            className={`min-h-9 min-w-11 rounded-full border px-3.5 text-xs font-medium transition pointer-coarse:min-h-11 ${
              selectedTag === null
                ? "border-accent bg-accent-soft text-accent"
                : "border-line text-muted hover:border-accent hover:text-fg"
            }`}
          >
            전체 {posts.length}
          </button>
          {visibleTags.map(({ tag, count }) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => selectTag(tag)}
                className={`min-h-9 min-w-11 rounded-full border px-3.5 text-xs transition pointer-coarse:min-h-11 ${
                  active
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-line text-muted hover:border-accent hover:text-fg"
                }`}
              >
                #{tag} <span className="tabular-nums opacity-75">{count}</span>
              </button>
            );
          })}
          {extraCount > 0 && (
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
                      className="group grid gap-y-1 py-3.5 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-x-6"
                    >
                      <time dateTime={p.date} className="text-xs text-muted tabular-nums">
                        {shortDate(p.date)}
                      </time>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-fg-strong transition group-hover:text-accent sm:text-lg">
                          {p.title}
                        </h3>
                        <p className="mt-1 line-clamp-1 text-sm text-muted sm:line-clamp-2">{p.description}</p>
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
            onClick={() => selectTag(null)}
            className="mt-4 min-h-11 rounded-lg border border-line px-5 text-sm text-fg transition hover:border-accent hover:text-accent"
          >
            모든 글 보기
          </button>
        </div>
      )}
    </div>
  );
}
