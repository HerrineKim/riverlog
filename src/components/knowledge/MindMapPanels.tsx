"use client";

import IntentLink from "@/components/IntentLink";
import { useEffect, useState, type ComponentProps, type ReactNode, type Ref, type RefObject } from "react";
import type { PlacedNode } from "@/lib/graph-layout";
import { REFERENCE_COLOR, toneFor } from "./mindmap-scene";
import type { Connection } from "./useGraphIndex";

type Theme = keyof typeof REFERENCE_COLOR;
export type Category = { id: string; name: string; color: string; count: number };

export function SearchPanel({
  inputProps,
  draft,
  query,
  results,
  showResults,
  onClear,
  onSelect,
}: {
  inputProps: ComponentProps<"input">;
  draft: string;
  query: string;
  results: PlacedNode[] | null;
  showResults: boolean;
  onClear: () => void;
  onSelect: (node: PlacedNode) => void;
}) {
  return (
    <div className="pointer-events-auto w-full max-w-xs">
      <div className="relative">
        <input
          type="search"
          enterKeyHint="search"
          {...inputProps}
          placeholder="노드나 #태그 찾기…"
          aria-label="마인드맵에서 노드 찾기"
          className="w-full min-h-11 rounded-lg border border-control bg-bg-elev/95 px-4 py-2 text-sm text-fg-strong placeholder:text-muted focus:border-accent pointer-coarse:text-base"
        />
        <p className="sr-only" aria-live="polite">
          {results ? `검색 결과 ${results.length}개${results.length ? ", 일치하는 노드만 강조했어요" : ""}` : ""}
        </p>
        {draft.trim() && draft.trim() !== query && (
          <p className="mt-1.5 px-3 text-xs text-muted">Enter로 검색</p>
        )}
        {results && showResults && (
          <div className="mt-2 overflow-hidden rounded-xl border border-line bg-bg-elev text-sm shadow-xl">
            <p className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs text-muted">
              <span>
                “{query}” {results.length ? `${results.length}개 일치` : "에 해당하는 노드가 없어요"}
              </span>
              <button type="button" onClick={onClear} className="-my-1 rounded-md px-2 py-1 hover:text-fg-strong pointer-coarse:min-h-11">
                지우기
              </button>
            </p>
            {results.length > 0 && (
              <ul className="max-h-64 overflow-y-auto">
                {results.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(r)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-accent-soft pointer-coarse:min-h-11"
                    >
                      <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />
                      <span className="truncate text-fg-strong">{r.name}</span>
                      <span className="ml-auto shrink-0 text-xs text-muted">{r.kind === "doc" ? "노트" : "분야"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const LEGEND_LINE = "-my-1 overflow-x-auto py-1 whitespace-nowrap [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4";
const LEGEND_LAYOUT = {
  wrap: "flex-wrap sm:max-w-md sm:justify-end",
  line: `${LEGEND_LINE} sm:max-w-md`,
  // From 640px the card covers the left 25rem of a low map
  "line-beside-card": `${LEGEND_LINE} sm:max-w-[calc(100%-24.5rem)]`,
};

/** Wraps freely; in one line it scrolls sideways instead, leaving the height to the zoom bar and the selected node card. */
export function CategoryLegend({
  categories,
  dark,
  layout,
  onPick,
  ref,
}: {
  categories: Category[];
  dark: boolean;
  layout: keyof typeof LEGEND_LAYOUT;
  onPick: (id: string) => void;
  ref: RefObject<HTMLUListElement | null>;
}) {
  const [hasMore, setHasMore] = useState(false);
  const checkMore = (ul: HTMLUListElement) => setHasMore(ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 1);

  useEffect(() => {
    const ul = ref.current;
    if (!ul) return;
    const observer = new ResizeObserver(() => checkMore(ul));
    observer.observe(ul);
    return () => observer.disconnect();
  }, [ref]);

  return (
    <ul
      ref={ref}
      onScroll={(e) => checkMore(e.currentTarget)}
      className={`pointer-events-auto flex gap-1.5 ${LEGEND_LAYOUT[layout]} ${hasMore ? "[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)]" : ""}`}
    >
      {categories.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            onClick={() => onPick(c.id)}
            onFocus={(e) => e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" })}
            className="flex scroll-ml-4 scroll-mr-12 -scroll-mt-6 items-center gap-1.5 rounded-full border border-line bg-bg-elev/95 px-2.5 py-1 text-xs text-fg transition hover:border-accent pointer-coarse:min-h-11"
          >
            <span className="size-2 shrink-0 rounded-full" style={{ background: toneFor(c.color, dark), boxShadow: `0 0 8px ${toneFor(c.color, dark)}${dark ? "" : "66"}` }} />
            {c.name}
            <span className="text-muted tabular-nums">{c.count}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A row in the selected node card: a dot, the node name and a trailing marker. */
function NodeButton({ node, onSelect, children }: { node: PlacedNode; onSelect: (node: PlacedNode) => void; children?: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(node)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-fg hover:bg-accent-soft hover:text-accent pointer-coarse:min-h-11"
      >
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: node.color }} />
        <span className="truncate">{node.name}</span>
        {children}
      </button>
    </li>
  );
}

export function SelectedNodeCard({
  selected,
  members,
  connections,
  theme,
  onSelect,
  onReset,
  low,
  tiny,
  ref,
}: {
  selected: PlacedNode;
  members: PlacedNode[];
  connections: Connection[];
  theme: Theme;
  onSelect: (node: PlacedNode) => void;
  onReset: () => void;
  low: boolean;
  tiny: boolean;
  ref: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      role="region"
      aria-label="선택한 노드"
      className={`pointer-events-auto flex w-full max-w-sm -scroll-mt-6 scroll-mb-4 scroll-pb-20 flex-col self-center overflow-y-auto rounded-2xl border border-line bg-bg-elev px-4 shadow-2xl sm:absolute sm:left-4 sm:max-h-[min(calc(100%-1rem),max(100dvh-13.25rem,10.75rem))] max-h-[max(100dvh-12rem,min(12.5rem,100dvh-4rem-3px-var(--bar)))] ${tiny ? "pt-2" : "pt-4"} ${low ? "sm:bottom-2" : "sm:bottom-4"}`}
    >
      <p className={tiny ? "sr-only" : "mb-1.5 flex items-center gap-2 text-xs text-muted"}>
        <span className="size-2 shrink-0 rounded-full" style={{ background: selected.color }} />
        {selected.path}
      </p>
      <p className="text-lg font-semibold text-fg-strong">{selected.name}</p>
      {selected.excerpt && <p className="mt-1 line-clamp-3 shrink-0 text-sm leading-relaxed text-muted">{selected.excerpt}</p>}
      {members.length > 0 && (
        <ul className={`mt-3 max-h-48 space-y-0.5 overflow-y-auto border-t border-line pt-2 text-sm ${members.length > 2 ? "min-h-20" : "shrink-0"}`}>
          {members.map((c) => (
            <NodeButton key={c.id} node={c} onSelect={onSelect}>
              {c.kind !== "doc" && (
                <span aria-hidden className="ml-auto text-xs text-muted">
                  ›
                </span>
              )}
            </NodeButton>
          ))}
        </ul>
      )}
      {selected.kind === "doc" && connections.length > 0 && (
        <div className={`mt-3 flex flex-col border-t border-line pt-2 ${connections.length > 2 ? "min-h-24" : "shrink-0"}`}>
          <p className="mb-1 text-xs font-semibold text-muted">연결된 노트</p>
          <ul className="max-h-40 min-h-0 space-y-0.5 overflow-y-auto text-sm">
            {connections.map(({ node: c, kind }) => (
              <NodeButton key={c.id} node={c} onSelect={onSelect}>
                <span className="ml-auto shrink-0 text-xs" style={{ color: kind === "reference" ? REFERENCE_COLOR[theme] : undefined }}>
                  {kind === "reference" ? "링크" : "같은 태그"}
                </span>
              </NodeButton>
            ))}
          </ul>
        </div>
      )}
      <div className={`sticky bottom-0 flex shrink-0 gap-2 bg-bg-elev ${tiny ? "py-2" : "pt-3 pb-4"}`}>
        {selected.href && (
          <IntentLink href={selected.href} className="flex min-h-11 items-center gap-1 rounded-lg bg-accent px-4 text-sm font-medium text-accent-ink transition hover:ring-2 hover:ring-accent hover:ring-offset-2 hover:ring-offset-bg-elev">
            {selected.kind === "doc" ? "노트 열기" : "사전에서 보기"} <span aria-hidden>→</span>
            <span className="sr-only">({selected.name})</span>
          </IntentLink>
        )}
        <button type="button" onClick={onReset} className="min-h-11 rounded-lg border border-line px-4 text-sm text-muted hover:text-fg-strong">
          지도 전체 보기
        </button>
      </div>
    </div>
  );
}

const ZOOM_STEP = 0.08;
const ZOOM_BUTTON = "grid size-8 place-items-center rounded-full text-lg pointer-coarse:size-11 leading-none text-fg-strong hover:bg-accent-soft hover:text-accent";

// Centered from 640px, but never above the wrapped category buttons: up to 4 rows, 3 on touch from 768px
const ZOOM_UPRIGHT =
  "absolute right-4 bottom-20 flex-col sm:top-[max(50%,17rem)] sm:bottom-auto sm:-translate-y-1/2 sm:pointer-coarse:top-[max(50%,22.25rem)] md:pointer-coarse:top-[max(50%,19rem)]";

/** Upright on the right edge of the map, below the category buttons; docked, it lies flat: above the node card, or in the bottom right corner from 640px. */
export function ZoomBar({ zoom, docked, onZoom, ref }: { zoom: number; docked: boolean; onZoom: (z: number) => void; ref?: Ref<HTMLDivElement> }) {
  const zoomIn = (
    <button key="in" type="button" onClick={() => onZoom(zoom + ZOOM_STEP)} aria-label="확대" className={ZOOM_BUTTON}>
      +
    </button>
  );
  const zoomOut = (
    <button key="out" type="button" onClick={() => onZoom(zoom - ZOOM_STEP)} aria-label="축소" className={ZOOM_BUTTON}>
      −
    </button>
  );
  const slider = (
    <input
      key="slider"
      type="range"
      min={0}
      max={1}
      step={0.005}
      value={zoom}
      onChange={(e) => onZoom(Number(e.target.value))}
      aria-label="확대·축소"
      aria-orientation={docked ? "horizontal" : "vertical"}
      className={`cursor-grab accent-[var(--accent)] active:cursor-grabbing ${docked ? "h-6 w-32 pointer-coarse:h-11 sm:w-24" : "h-32 w-6 pointer-coarse:w-11 sm:h-40"}`}
      style={docked ? undefined : { writingMode: "vertical-lr", direction: "rtl" }}
    />
  );
  return (
    <div role="group" aria-label="확대·축소" ref={ref}
      className={`pointer-events-auto flex items-center gap-1 rounded-full border border-line bg-bg-elev/95 p-1.5 shadow-lg max-sm:scroll-mt-[clamp(1px-1.5rem,100dvh-18rem-2px-var(--bar),0px)] ${docked ? "self-end sm:absolute sm:right-4 sm:bottom-4" : ZOOM_UPRIGHT}`}>
      {docked ? [zoomOut, slider, zoomIn] : [zoomIn, slider, zoomOut]}
    </div>
  );
}

export function MapHint({ theme, brief }: { theme: Theme; brief: boolean }) {
  return (
    <p className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-bg-elev/90 px-3 py-1 text-xs whitespace-nowrap text-muted">
      {!brief && <span className="hidden sm:inline">드래그해서 회전 · 오른쪽 드래그로 이동 · 스크롤이나 오른쪽 바로 확대 · 노드를 클릭해 초점 ·</span>}
      <span className="inline-block h-px w-4 opacity-70" style={{ background: REFERENCE_COLOR[theme] }} />
      노트 간 링크
      <span className="inline-block h-px w-4 bg-muted" />
      같은 태그
    </p>
  );
}
