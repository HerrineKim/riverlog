"use client";

import IntentLink from "@/components/IntentLink";
import UrlStateSync from "@/components/UrlStateSync";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import useMediaQuery from "@/hooks/useMediaQuery";
import useSearchOnEnter from "@/hooks/useSearchOnEnter";
import useTheme from "@/hooks/useTheme";
import useUrlState from "@/hooks/useUrlState";
import type { PlacedNode } from "@/lib/graph-layout";
import type { GraphLink } from "@/lib/knowledge-graph";
import { makeMatcher } from "@/lib/search";
import { MindMapScene } from "./mindmap-scene";
import { CategoryLegend, MapHint, SearchPanel, SelectedNodeCard, ZoomBar, type Category } from "./MindMapPanels";
import useGraphIndex from "./useGraphIndex";

function webglAvailable() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

/** Too short for the upright zoom bar to clear the search box and the category buttons (they are taller on touch). */
const LOW_SCREEN = "(max-height: 36rem), (max-height: 42rem) and (width < 40rem), (max-height: 42rem) and (pointer: coarse), (max-height: 44.75rem) and (width < 40rem) and (pointer: coarse)";
const TINY_SCREEN = "(width < 40rem) and (max-height: 302px), (width < 40rem) and (max-height: 314px) and (pointer: coarse)";
const SHORT_WIDE = "(min-width: 40rem) and (max-height: 383px)";
const CARD_BESIDE_LEGEND = "(min-width: 40rem) and (max-width: 53rem) and (max-height: 42rem), (min-width: 40rem) and (max-width: 53rem) and (max-height: 46rem) and (pointer: coarse)";

const show = (el: Element | null) => el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });

export default function MindMapCanvas({
  data,
  categories,
}: {
  data: { nodes: PlacedNode[]; links: GraphLink[] };
  categories: Category[];
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MindMapScene | null>(null);
  const [failed, setFailed] = useState(() => !webglAvailable());
  const theme = useTheme();
  const dark = theme === "dark";
  const { byId, neighbors, connectionsOf, childrenOf } = useGraphIndex(data);
  // The focused node and the search live in the URL, so a view of the map can be shared
  const [selectedId, setSelectedId] = useUrlState("node", "");
  const selected = byId.get(selectedId) ?? null;
  const setSelected = useCallback((node: PlacedNode | null) => setSelectedId(node?.id ?? ""), [setSelectedId]);
  // A new search drops the selection so its hits show
  const { query, draft, inputProps, clear } = useSearchOnEnter("q", () => setSelected(null));

  // Nodes whose name, summary, tags or path contain the submitted query
  const results = useMemo(() => {
    const match = makeMatcher(query);
    if (!match) return null;
    return data.nodes.filter((n) => match(`${n.name} ${n.excerpt ?? ""} ${n.path}`, n.tags));
  }, [query, data]);
  const hits = useMemo(() => (results?.length ? new Set(results.map((n) => n.id)) : null), [results]);

  // A selected node focuses its neighborhood; otherwise search hits stay lit
  const isLit = useCallback(
    (id: string) => (selected ? selected.id === id || !!neighbors.get(selected.id)?.has(id) : !hits || hits.has(id)),
    [selected, hits, neighbors],
  );

  const isLinkLit = useCallback(
    (l: GraphLink) =>
      selected
        ? isLit(l.target) && isLit(l.source) && (selected.id === l.target || selected.id === l.source || l.kind === "member")
        : !hits || (hits.has(l.target) && hits.has(l.source)),
    [selected, hits, isLit],
  );

  const [zoom, setZoom] = useState(0.5);
  const wide = useMediaQuery("(min-width: 40rem)");
  const low = useMediaQuery(LOW_SCREEN);
  const tiny = useMediaQuery(TINY_SCREEN);
  const cardBesideLegend = useMediaQuery(CARD_BESIDE_LEGEND);
  const compact = !!selected && !wide;
  const cardRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLUListElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Opening or closing the card moves the controls and changes the page height, so focus could end up off screen
  const reveal = useCallback(() => {
    const focused = document.activeElement;
    const button = legendRef.current?.contains(focused) ? focused : null;
    if (!cardRef.current || !window.matchMedia(`(width < 40rem), ${SHORT_WIDE}`).matches) {
      if (overlayRef.current?.contains(focused)) show(focused);
      return;
    }
    show(button);
    show(cardRef.current);
    if (window.matchMedia(LOW_SCREEN).matches) show(zoomRef.current);
    // On the shortest screens both don't fit: keyboard focus wins over the card
    if (button?.matches(":focus-visible")) show(button);
  }, []);
  useLayoutEffect(reveal, [reveal, selectedId, compact]);

  useEffect(() => {
    if (!selectedId) return;
    let width = window.innerWidth;
    let frame = 0;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
    };
  }, [reveal, selectedId]);

  // A phone's address bar can cross this boundary mid-scroll, so only keyboard focus may move the page here
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (overlayRef.current?.contains(focused) && focused?.matches(":focus-visible")) show(focused);
  }, [low]);

  const select = useCallback(
    (node: PlacedNode) => {
      setSelected(node);
      sceneRef.current?.focusOn(node);
    },
    [setSelected],
  );
  const onBackground = useCallback(() => setSelected(null), [setSelected]);

  // One scene per data set; it draws on demand and owns its canvas and label layer
  useEffect(() => {
    const host = stageRef.current;
    if (!host || failed) return;
    let scene: MindMapScene;
    try {
      scene = new MindMapScene(host, data.nodes, data.links, { onSelect: select, onBackground, onZoom: setZoom });
    } catch {
      // The probe passed but the renderer still failed (context limit, blocklisted GPU)
      queueMicrotask(() => setFailed(true));
      return;
    }
    sceneRef.current = scene;
    // A shared link opens on its node
    const linked = byId.get(new URLSearchParams(location.search).get("node") ?? "");
    if (linked) scene.focusOn(linked);
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [data, byId, failed, select, onBackground]);

  // Restyle on focus, search or theme changes: only color buffers are rewritten
  useEffect(() => {
    sceneRef.current?.setStyle({
      dark,
      isLit,
      isLinkLit,
      dimmed: !!(selected || hits),
      labelled: (n) => n.kind === "category" || (!!(selected || hits) && isLit(n.id)),
      labelNearby: !(selected || hits),
    });
  }, [data, dark, selected, hits, isLit, isLinkLit]);

  const zoomTo = useCallback((z: number) => {
    const clamped = Math.min(1, Math.max(0, z));
    sceneRef.current?.zoomTo(clamped);
    setZoom(clamped);
  }, []);

  // Frame the search hits when there are any, the whole map otherwise
  const reset = () => {
    setSelected(null);
    sceneRef.current?.fit(hits);
    if (!hits) sceneRef.current?.resumeSpin();
  };

  const firstFit = useRef(true);
  useEffect(() => {
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    sceneRef.current?.fit(hits);
  }, [hits]);

  // Escape clears the selection, like clicking the background
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target instanceof HTMLInputElement && e.target.type === "search")) setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSelected]);

  return (
    <div className="relative h-full w-full overflow-hidden max-sm:grid max-sm:grid-cols-1">
      <div ref={stageRef} className="absolute inset-0" />
      <p className="sr-only">
        3D 마인드맵은 마우스나 터치로 보는 시각화예요. 화면 낭독기나 키보드로는 아래 검색창과 분야 버튼으로 노드를 고르거나,{" "}
        <IntentLink href="/knowledge/dictionary">계층형 사전</IntentLink>에서 같은 노트를 목록으로 볼 수 있어요.
      </p>
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">
          <p>
            이 브라우저에서는 3D 마인드맵을 그릴 수 없어요(WebGL 미지원).{" "}
            <IntentLink href="/knowledge/dictionary" className="text-accent underline">
              계층형 사전
            </IntentLink>
            에서 같은 노트를 볼 수 있어요.
          </p>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {selected ? `${selected.name} 선택됨. ${selected.kind === "doc" ? "노트" : "분야"}, ${selected.path}` : ""}
      </p>

      <div ref={overlayRef} className="pointer-events-none flex flex-col justify-between max-sm:relative sm:absolute sm:inset-0">
        {/* Search + legend */}
        <div className={`flex shrink-0 flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between ${compact || (low && !wide) ? "pb-2" : ""}`}>
          <SearchPanel
            inputProps={inputProps}
            draft={draft}
            query={query}
            results={results}
            showResults={!selected}
            onClear={clear}
            onSelect={select}
          />
          <CategoryLegend
            categories={categories}
            dark={dark}
            layout={low || compact || (selected && cardBesideLegend) ? (selected ? "line-beside-card" : "line") : "wrap"}
            ref={legendRef}
            onPick={(id) => {
              const n = byId.get(id);
              if (n) select(n);
            }}
          />
        </div>

        <div className={`flex flex-col gap-2 px-4 [--bar:2.75rem] pointer-coarse:[--bar:3.5rem] ${selected ? "pb-4" : "pb-12"}`}>
          <ZoomBar ref={zoomRef} zoom={zoom} docked={compact || low} onZoom={zoomTo} />
          {selected && (
            <SelectedNodeCard
              selected={selected}
              members={childrenOf.get(selected.id) ?? []}
              connections={connectionsOf.get(selected.id) ?? []}
              theme={theme}
              onSelect={select}
              onReset={reset}
              low={low}
              tiny={tiny}
              ref={cardRef}
            />
          )}
        </div>
      </div>

      {!selected && <MapHint theme={theme} brief={low} />}
      <UrlStateSync />
    </div>
  );
}
