"use client";

import IntentLink from "@/components/IntentLink";
import UrlStateSync from "@/components/UrlStateSync";
import { useEffect, useMemo, useState } from "react";
import NoResults from "@/components/NoResults";
import SearchField from "@/components/SearchField";
import useSearchOnEnter from "@/hooks/useSearchOnEnter";
import useStickyBarOffset from "@/hooks/useStickyBarOffset";
import useUrlState from "@/hooks/useUrlState";
import { formatDate } from "@/lib/format";
import { type DateKey, type FlatNote, DICTIONARY_URL, countMatchingNotes, withDetails, flattenNotes, groupByInitial, sortByDate } from "@/lib/knowledge-dictionary";
import { isRecord } from "@/lib/guards";
import { makeMatcher } from "@/lib/search";
import type { LiteNode } from "./types";

let cachedDetails: Record<string, unknown> | null = null;

type Mode = "tree" | "index" | "date";

/** A URL value, or the fallback when it isn't one of the allowed values. */
const oneOf = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

export default function DictionaryBrowser({ tree: outline }: { tree: LiteNode }) {
  // View, sort and search live in the URL, so "the index, filtered to #react" is a shareable link
  const { query, draft, inputProps, clear, focus } = useSearchOnEnter("q");
  const [modeParam, setMode] = useUrlState("view", "tree");
  const [openParam, setOpenParam] = useUrlState("open", "");
  const [dateParam, setDateKey] = useUrlState("date", "created");
  const [order, setOrder] = useUrlState("order", "new");
  const mode = oneOf<Mode>(modeParam, ["tree", "index", "date"], "tree");
  const categoryIds = useMemo(() => new Set(outline.children.map((c) => c.id)), [outline]);
  const openIds = useMemo(
    () => new Set(openParam.split(",").filter((id) => categoryIds.has(id))),
    [openParam, categoryIds],
  );
  const toggleCategory = (id: string) => {
    const next = new Set(openIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpenParam([...next].join(","));
  };
  const dateKey = oneOf<DateKey>(dateParam, ["created", "updated"], "created");
  const newestFirst = order !== "old";
  const barRef = useStickyBarOffset<HTMLDivElement>();
  const clearSearch = () => {
    clear();
    focus();
  };

  const activeMatcher = useMemo(() => makeMatcher(query), [query]);
  const isSearching = activeMatcher !== null;
  const shouldLoadDetails = isSearching || draft.trim().length > 0 || mode !== "tree" || openIds.size > 0;
  const [details, setDetails] = useState(() => cachedDetails);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (details || !shouldLoadDetails) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(DICTIONARY_URL, { signal: controller.signal });
        if (!response.ok) throw new Error(response.statusText);
        const data: unknown = await response.json();
        if (controller.signal.aborted) return;
        if (!isRecord(data)) throw new Error("Invalid dictionary");
        if (process.env.NODE_ENV !== "development") cachedDetails = data;
        setFailed(false);
        setDetails(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [details, shouldLoadDetails, attempt]);

  const loaded = details !== null;
  const tree = useMemo(() => details ? withDetails(outline, details) : outline, [outline, details]);
  const all = useMemo(() => flattenNotes(tree), [tree]);
  const matches = useMemo(() => {
    if (!activeMatcher || !loaded) return null;
    return new Set(
      all
        .filter(({ node, trail }) => activeMatcher([node.name, node.excerpt ?? "", trail.join(" ")].join(" "), node.tags ?? []))
        .map((f) => f.node.id),
    );
  }, [all, activeMatcher, loaded]);
  const searchReady = matches !== null;

  const visible = (n: LiteNode): boolean =>
    !matches || matches.has(n.id) || n.children.some(visible);

  const matched = useMemo(() => (matches ? all.filter((f) => matches.has(f.node.id)) : all), [all, matches]);
  const index = useMemo(() => groupByInitial(matched), [matched]);
  const byDate = useMemo(() => sortByDate(matched, dateKey, newestFirst), [matched, dateKey, newestFirst]);

  const resultCount = matched.length;
  const hasDraft = draft.trim() !== "" && draft.trim() !== query;

  return (
    <div>
      <UrlStateSync />
      <div ref={barRef} className="sticky top-14 z-20 -mx-4 flex flex-wrap items-center gap-3 border-b border-line/70 bg-bg px-4 py-3 sm:-mx-6 sm:px-6">
        <SearchField label="노트 검색" placeholder="용어, 주제, #태그로 찾기…" inputProps={inputProps} className="min-w-0 flex-1 basis-full sm:basis-auto" />
        <Segmented
          label="보기 방식"
          value={mode}
          onChange={setMode}
          options={[
            ["tree", "분야별"],
            ["index", "가나다·ABC"],
            ["date", "날짜순"],
          ]}
        />
        {mode === "date" && (
          <>
            <Segmented
              label="날짜 기준"
              value={dateKey}
              onChange={setDateKey}
              options={[
                ["created", "추가일"],
                ["updated", "수정일"],
              ]}
            />
            <Segmented
              label="정렬 순서"
              value={newestFirst ? "new" : "old"}
              onChange={setOrder}
              options={[
                ["new", "최신순"],
                ["old", "오래된순"],
              ]}
            />
          </>
        )}
        <span className="min-w-18 text-xs text-muted tabular-nums" aria-live="polite">
          <span className={hasDraft ? "max-sm:sr-only" : undefined}>
            {isSearching && !loaded ? (failed ? "검색할 수 없음" : "검색 대기 중") : `${resultCount}개 항목`}
          </span>
          {hasDraft && <span className="text-accent"><span className="hidden sm:inline"> · </span>Enter로 검색</span>}
        </span>
      </div>

      {failed ? (
        <p role="alert" className="mt-4 text-sm">
          노트 요약과 태그를 불러오지 못했어요.{" "}
          <button type="button" className="text-accent underline" onClick={() => {
            focus();
            setFailed(false);
            setAttempt((n) => n + 1);
          }}>다시 불러오기</button>
        </p>
      ) : shouldLoadDetails && !loaded && (
        <p role="status" className="sr-only">노트 요약과 태그를 불러오는 중이에요.</p>
      )}

      {searchReady && resultCount === 0 && (
        <NoResults className="py-16" searched={isSearching} onClear={clearSearch}>
          “{query.trim()}”에 해당하는 노트가 없어요.
        </NoResults>
      )}

      {mode === "tree" ? (
        <div className="below-sticky-bar mt-8 divide-y divide-line/60 border-y border-line/60">
          {tree.children.filter(visible).map((cat) => {
            const isOpen = searchReady || openIds.has(cat.id);
            const catCount = countMatchingNotes(cat, matches);
            const panelId = `panel-${cat.id}`;
            return (
              <section key={cat.id} id={`cat-${cat.id}`}>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <h2 className="min-w-0 flex-1 text-lg font-bold text-fg-strong sm:text-xl">
                    {searchReady ? (
                      <span className="flex min-h-11 items-center gap-3">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: cat.color }} aria-hidden />
                        <span>{cat.name}</span>
                        <span data-category-count={cat.id} className="shrink-0 text-sm font-normal text-muted tabular-nums">
                          {catCount}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-category={cat.id}
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? panelId : undefined}
                        onClick={() => toggleCategory(cat.id)}
                        className="flex min-h-11 w-full items-center gap-3 text-left"
                      >
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: cat.color }} aria-hidden />
                        <span>{cat.name}</span>
                        <span data-category-count={cat.id} className="shrink-0 text-sm font-normal text-muted tabular-nums">
                          {catCount}
                        </span>
                        <svg
                          viewBox="0 0 16 16"
                          className={`ml-auto size-4 shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                          fill="currentColor"
                          aria-hidden
                        >
                          <path d="M3.5 6 8 10.5 12.5 6z" />
                        </svg>
                      </button>
                    )}
                  </h2>
                  <IntentLink
                    href={cat.href}
                    aria-label={`${cat.name} 분야 페이지로 이동`}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 text-xs font-medium text-muted hover:text-accent"
                  >
                    분야 보기
                  </IntentLink>
                </div>
                {isOpen && (
                  <div id={panelId} className="pt-2 pb-6 sm:pl-[22px]">
                    {cat.excerpt && <p className="mb-4 text-sm text-muted">{cat.excerpt}</p>}
                    <Entries nodes={cat.children} visible={visible} matches={matches} level={0} />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : mode === "date" ? (
        <ol className="below-sticky-bar mt-8 divide-y divide-line/60">
          {byDate.map(({ node, trail }) => (
            <li key={node.id} className="grid gap-1 py-3 sm:grid-cols-[7rem_minmax(0,16rem)_1fr] sm:gap-6">
              <p className="text-sm text-muted tabular-nums">
                <time dateTime={node[dateKey]}>{formatDate(node[dateKey]) || "-"}</time>
                {dateKey === "updated" && node.created && node.updated?.slice(0, 10) === node.created.slice(0, 10) && (
                  <span className="ml-1.5 text-xs text-accent">새 노트</span>
                )}
              </p>
              <div>
                <NoteTitle node={node} trail={trail} />
              </div>
              <p className="line-clamp-2 text-sm text-muted">{node.excerpt}</p>
            </li>
          ))}
        </ol>
      ) : (
        <div className="below-sticky-bar mt-8">
          {index.length > 0 && (
            <nav aria-label="색인 바로가기" className="mb-8 flex flex-wrap gap-1.5">
              {index.map(([k]) => (
                <a key={k} href={`#idx-${k}`} className="grid size-8 place-items-center rounded-md border border-line text-sm text-muted hover:border-accent hover:text-accent pointer-coarse:size-11">
                  {k}
                </a>
              ))}
            </nav>
          )}
          <div className="space-y-10">
            {index.map(([k, items]) => (
              <section key={k} id={`idx-${k}`}>
                <h2 className="mb-3 font-display text-4xl text-accent">{k}</h2>
                <dl className="divide-y divide-line/60">
                  {items.map(({ node, trail }) => (
                    <div key={node.id} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,16rem)_1fr] sm:gap-6">
                      <dt>
                        <NoteTitle node={node} trail={trail} />
                      </dt>
                      <dd className="line-clamp-2 text-sm text-muted">{node.excerpt}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** A note's title link over its category dot and folder trail. */
function NoteTitle({ node, trail }: FlatNote) {
  return (
    <>
      <IntentLink href={node.href} className="font-medium text-fg-strong hover:text-accent pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
        {node.name}
      </IntentLink>
      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: node.color }} />
        {trail.join(" › ")}
      </p>
    </>
  );
}

function Entries({ nodes, visible, matches, level }: { nodes: LiteNode[]; visible: (n: LiteNode) => boolean; matches: Set<string> | null; level: number }) {
  const docs = nodes.filter((n) => n.children.length === 0 && visible(n));
  const groups = nodes.filter((n) => n.children.length > 0 && visible(n));
  return (
    <div className={level === 0 ? "mt-1" : "mt-3"}>
      {docs.length > 0 && (
        <dl className="grid gap-x-8 sm:grid-cols-2">
          {docs.map((d) => (
            <div key={d.id} className="border-b border-line/50 py-3">
              <dt>
                <IntentLink href={d.href} className="font-medium text-fg-strong pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center decoration-accent underline-offset-4 hover:text-accent hover:underline">
                  {d.name}
                </IntentLink>
              </dt>
              {d.excerpt && <dd className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{d.excerpt}</dd>}
            </div>
          ))}
        </dl>
      )}
      {groups.map((g) => (
        <div key={g.id} className={`mt-7 ${level > 0 ? "border-l border-line pl-4" : ""}`}>
          <h3 className={`flex items-baseline gap-2 font-semibold text-fg-strong ${level === 0 ? "text-lg" : "text-base"}`}>
            <IntentLink href={g.href} className="hover:text-accent pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              {g.name}
            </IntentLink>
            <span className="text-xs font-normal text-muted tabular-nums">{countMatchingNotes(g, matches)}</span>
          </h3>
          {g.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted">{g.excerpt}</p>}
          <Entries nodes={g.children} visible={visible} matches={matches} level={level + 1} />
        </div>
      ))}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  return (
    <div className="inline-flex rounded-full border border-line p-0.5 text-sm" role="group" aria-label={label}>
      {options.map(([k, text]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={`rounded-full px-3 py-1 transition pointer-coarse:min-h-11 ${value === k ? "bg-bg-elev text-fg-strong shadow-sm ring-1 ring-line" : "text-muted hover:text-fg"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
