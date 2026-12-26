"use client";

import IntentLink from "@/components/IntentLink";
import { useEffect, useMemo, useState } from "react";
import NoResults from "@/components/NoResults";
import SearchField from "@/components/SearchField";
import useSearchOnEnter from "@/hooks/useSearchOnEnter";
import useStickyBarOffset from "@/hooks/useStickyBarOffset";
import useUrlState from "@/hooks/useUrlState";
import { formatDate } from "@/lib/format";
import { type DateKey, type FlatNote, DICTIONARY_URL, withDetails, flattenNotes, groupByInitial, sortByDate } from "@/lib/knowledge-dictionary";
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
  const [dateParam, setDateKey] = useUrlState("date", "created");
  const [order, setOrder] = useUrlState("order", "new");
  const mode = oneOf<Mode>(modeParam, ["tree", "index", "date"], "tree");
  const dateKey = oneOf<DateKey>(dateParam, ["created", "updated"], "created");
  const newestFirst = order !== "old";
  const barRef = useStickyBarOffset<HTMLDivElement>();
  const clearSearch = () => {
    clear();
    focus();
  };

  const [details, setDetails] = useState(() => cachedDetails);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (details) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(DICTIONARY_URL, { signal: controller.signal });
        if (!response.ok) throw new Error(response.statusText);
        const data: unknown = await response.json();
        if (controller.signal.aborted) return;
        if (!isRecord(data)) throw new Error("Invalid dictionary");
        if (process.env.NODE_ENV !== "development") cachedDetails = data;
        setDetails(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [details, attempt]);

  const loaded = details !== null;
  const tree = useMemo(() => details ? withDetails(outline, details) : outline, [outline, details]);
  const all = useMemo(() => flattenNotes(tree), [tree]);
  const matches = useMemo(() => {
    const match = makeMatcher(query);
    if (!match || !loaded) return null;
    return new Set(
      all
        .filter(({ node, trail }) => match([node.name, node.excerpt ?? "", trail.join(" ")].join(" "), node.tags ?? []))
        .map((f) => f.node.id),
    );
  }, [all, query, loaded]);

  const visible = (n: LiteNode): boolean =>
    !matches || matches.has(n.id) || n.children.some(visible);

  const matched = useMemo(() => (matches ? all.filter((f) => matches.has(f.node.id)) : all), [all, matches]);
  const index = useMemo(() => groupByInitial(matched), [matched]);
  const byDate = useMemo(() => sortByDate(matched, dateKey, newestFirst), [matched, dateKey, newestFirst]);

  const resultCount = matches ? matches.size : all.length;

  return (
    <div>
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
        <span className="text-xs text-muted tabular-nums" aria-live="polite">
          {query && !loaded ? (failed ? "검색할 수 없음" : "검색 대기 중") : `${resultCount}개 항목`}
          {draft.trim() && draft.trim() !== query && <span className="ml-1.5 text-accent">· Enter로 검색</span>}
        </span>
      </div>

      {failed ? (
        <p role="alert" className="mt-4 text-sm">
          노트 요약과 태그를 불러오지 못해 전체 목록을 보여 드려요.{" "}
          <button type="button" className="text-accent underline" onClick={() => {
            focus();
            setFailed(false);
            setAttempt((n) => n + 1);
          }}>요약과 태그 다시 불러오기</button>
        </p>
      ) : !loaded && (
        <p role="status" className="mt-4 text-sm text-muted">노트 요약과 태그를 불러오는 중이에요.</p>
      )}

      {resultCount === 0 && (
        <NoResults className="py-16" searched={!!query} onClear={clearSearch}>
          “{query}”에 해당하는 노트가 없어요.
        </NoResults>
      )}

      {mode === "tree" ? (
        <div className="below-sticky-bar mt-8 space-y-14">
          {tree.children.filter(visible).map((cat) => (
            <section key={cat.id} id={`cat-${cat.id}`}>
              <header className="flex items-baseline gap-3 border-b border-line pb-3">
                <span className="size-2.5 shrink-0 translate-y-[-2px] rounded-full" style={{ background: cat.color, boxShadow: `0 0 12px ${cat.color}` }} />
                <h2 className="text-2xl font-bold text-fg-strong">
                  <IntentLink href={cat.href} className="hover:text-accent pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
                    {cat.name}
                  </IntentLink>
                </h2>
                <span className="text-sm text-muted tabular-nums">{cat.docCount}</span>
              </header>
              {cat.excerpt && <p className="mt-3 text-sm text-muted">{cat.excerpt}</p>}
              <Entries nodes={cat.children} visible={visible} level={0} />
            </section>
          ))}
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

function Entries({ nodes, visible, level }: { nodes: LiteNode[]; visible: (n: LiteNode) => boolean; level: number }) {
  const docs = nodes.filter((n) => n.children.length === 0 && visible(n));
  const groups = nodes.filter((n) => n.children.length > 0 && visible(n));
  return (
    <div className={level === 0 ? "mt-5" : "mt-3"}>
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
            <span className="text-xs font-normal text-muted tabular-nums">{g.docCount}</span>
          </h3>
          {g.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted">{g.excerpt}</p>}
          <Entries nodes={g.children} visible={visible} level={level + 1} />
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
