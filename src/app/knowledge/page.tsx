import type { Metadata } from "next";
import { preload } from "react-dom";
import MindMap from "@/components/knowledge/MindMap";
import { GRAPH_URL } from "@/lib/graph-wire";
import ViewSwitch from "@/components/knowledge/ViewSwitch";
import { categoryColor, getKnowledgeTree, knowledgeStats } from "@/lib/knowledge";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "지식 창고 · 3D 마인드맵",
  description: "River가 정리한 개발·생활 지식 노트를 분야별 3D 마인드맵으로 둘러보기",
  path: "/knowledge",
});

export default function KnowledgeMapPage() {
  // Start the map data with the HTML instead of after hydration; MindMap's fetch then reuses this response
  preload(GRAPH_URL, { as: "fetch", crossOrigin: "anonymous" });
  const stats = knowledgeStats();
  const categories = getKnowledgeTree().children.map((c) => ({
    id: c.id,
    name: c.name,
    color: categoryColor(c.category),
    count: c.docCount,
  }));

  return (
    <main className="flex min-h-[calc(100dvh-3.5rem)] flex-col sm:h-[calc(100dvh-3.5rem)] sm:has-[[aria-label='선택한_노드']]:min-h-[20.5rem] sm:pointer-coarse:min-h-[13.375rem]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-4 py-3 sm:px-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-fg-strong">지식 창고</h1>
          <p className="text-sm text-muted">
            {stats.categories}개 분야 · {stats.notes}개 노트
          </p>
        </div>
        <ViewSwitch active="map" />
      </div>
      <div className="relative flex-1 bg-bg-sunken max-sm:grid max-sm:grid-cols-1 sm:min-h-0">
        <MindMap categories={categories} />
      </div>
    </main>
  );
}
