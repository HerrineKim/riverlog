import type { Metadata } from "next";
import IntentLink from "@/components/IntentLink";
import { notFound } from "next/navigation";
import { PathTrail } from "@/components/PathNav";
import SiteFooter from "@/components/SiteFooter";
import { categoryColor, getTag, getTags, getTrail, KNOWLEDGE_BASE, tagHref, TAGS_BASE } from "@/lib/knowledge";
import { pageMeta } from "@/lib/seo";

// Only the pages generated at build time exist; anything else is a real 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getTags().map((t) => ({ tag: t.tag }));
}

export async function generateMetadata({ params }: PageProps<"/knowledge/tags/[tag]">): Promise<Metadata> {
  const entry = getTag((await params).tag);
  return entry
    ? pageMeta({ title: `#${entry.tag}`, description: `‘${entry.tag}’ 태그가 붙은 노트 ${entry.notes.length}개`, path: `/knowledge/tags/${entry.tag.toLowerCase()}` })
    : {};
}

export default async function TagPage({ params }: PageProps<"/knowledge/tags/[tag]">) {
  const entry = getTag((await params).tag);
  if (!entry) notFound();

  return (
    <>
      <main className="mx-auto w-full max-w-4xl px-4 pt-12 pb-24 sm:px-6">
        <PathTrail
          steps={[
            { href: KNOWLEDGE_BASE, label: "사전" },
            { href: TAGS_BASE, label: "태그" },
          ]}
        />

        <header className="mt-5 border-b border-line pb-7">
          <h1 className="text-4xl font-bold tracking-tight wrap-anywhere text-fg-strong sm:text-5xl">
            <span className="text-accent">#</span>
            {entry.tag}
          </h1>
          <p className="mt-3 text-muted">노트 {entry.notes.length}개</p>
          {entry.related.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold text-muted">함께 쓰인 태그</p>
              <ul className="flex flex-wrap gap-1.5">
                {entry.related.map((r) => (
                  <li key={r.tag}>
                    <IntentLink
                      href={tagHref(r.tag)}
                      className="inline-flex items-baseline gap-1 rounded-full border border-line px-2.5 py-0.5 text-sm text-fg transition hover:border-accent hover:text-accent pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center"
                    >
                      #{r.tag}
                      <span className="text-xs text-muted tabular-nums">{r.count}</span>
                    </IntentLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </header>

        <ul className="divide-y divide-line">
          {entry.notes.map((n) => {
            const trail = getTrail(n).slice(0, -1);
            const color = categoryColor(n.category);
            return (
              <li key={n.id} className="py-5">
                {trail.length > 0 && <p className="mb-1 text-xs text-muted">{trail.map((t) => t.name).join(" › ")}</p>}
                <IntentLink href={n.href} className="flex items-start gap-2 pointer-coarse:-my-2 pointer-coarse:py-2 text-lg font-semibold text-fg-strong hover:text-accent pointer-coarse:min-h-11">
                  <span aria-hidden className="mt-[calc(0.5lh-0.1875rem)] size-1.5 shrink-0 rounded-full" style={{ background: color }} />
                  {n.doc?.title ?? n.name}
                </IntentLink>
                {n.doc?.excerpt && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{n.doc.excerpt}</p>}
                {n.doc && n.doc.tags.length > 1 && (
                  <ul className="mt-2 flex flex-wrap gap-1">
                    {n.doc.tags.map((t) =>
                      t.toLowerCase() === entry.tag ? null : (
                        <li key={t}>
                          <IntentLink href={tagHref(t)} className="rounded-full px-2 py-0.5 text-xs text-muted transition hover:bg-accent-soft hover:text-accent pointer-coarse:inline-flex pointer-coarse:justify-center pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center">
                            #{t}
                          </IntentLink>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
