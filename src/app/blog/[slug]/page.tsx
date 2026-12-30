import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Comments from "@/components/Comments";
import IntentLink from "@/components/IntentLink";
import JsonLd from "@/components/JsonLd";
import { BackNav } from "@/components/PathNav";
import Prose from "@/components/Prose";
import SiteFooter from "@/components/SiteFooter";
import Toc, { MobileToc } from "@/components/Toc";
import { adjacentPosts, getAllPosts, getPost, type Post } from "@/lib/blog";
import { formatDate } from "@/lib/format";
import { extractToc } from "@/lib/markdown";
import { articleLd, pageMeta } from "@/lib/seo";

// Only the pages generated at build time exist; anything else is a real 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post ? pageMeta(postSeo(post)) : {};
}

const postSeo = (post: Post) => ({
  title: post.title,
  description: post.description,
  path: `/blog/${post.slug}`,
  article: { published: post.date, tags: post.tags },
});

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const toc = extractToc(post.body);
  const { prev, next } = adjacentPosts(getAllPosts(), post.slug);

  return (
    <>
      <main>
        <JsonLd data={articleLd(postSeo(post))} />
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-14 pb-24 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="mx-auto w-full max-w-3xl min-w-0 lg:mr-0">
            <header className="pb-10">
              <BackNav
                href="/blog"
                label={
                  <>
                    <span aria-hidden>←</span> 모든 글<span className="sr-only"> (블로그)</span>
                  </>
                }
              />
              <h1 className="mt-6 text-3xl leading-tight font-bold text-balance text-fg-strong sm:text-[2.6rem]">
                {post.title}
              </h1>
              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-muted">
                <time dateTime={post.date}>{formatDate(post.date)}</time>
                <span aria-hidden>·</span>
                <span>{post.readingMinutes}분 읽기</span>
              </div>
            </header>
            <article>
              <MobileToc items={toc} className="mb-8 lg:hidden" />
              <Prose markdown={post.body} />
              {post.tags.length > 0 && (
                <ul aria-label="태그" className="mt-12 flex flex-wrap gap-2 text-xs">
                  {post.tags.map((t) => (
                    <li key={t} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-accent">
                      #{t}
                    </li>
                  ))}
                </ul>
              )}
              <Comments term={`blog/${post.slug}`} />
              {(prev || next) && (
                <nav aria-label="이전·다음 글" className="mt-16 grid gap-3 sm:grid-cols-2">
                  {prev ? <BlogPager post={prev} dir="prev" /> : <span />}
                  {next && <BlogPager post={next} dir="next" />}
                </nav>
              )}
            </article>
          </div>
          <div className="hidden lg:block">
            <div className="sticky top-24">
              <Toc items={toc} />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function BlogPager({ post, dir }: { post: Post; dir: "prev" | "next" }) {
  const dateLabel = formatDate(post.date);
  return (
    <IntentLink
      href={`/blog/${post.slug}`}
      aria-label={`${dir === "prev" ? "이전 글" : "다음 글"} ${dateLabel} ${post.title}`}
      className={`min-w-0 rounded-xl border border-line p-4 transition hover:border-accent ${dir === "next" ? "text-right sm:col-start-2" : ""}`}
    >
      <span className="text-xs text-muted">
        {dir === "prev" ? (
          <>
            <span aria-hidden>← </span>이전 글{dateLabel ? ` · ${dateLabel}` : ""}
          </>
        ) : (
          <>
            {dateLabel ? `${dateLabel} · ` : ""}다음 글<span aria-hidden className="ml-1 inline-block rotate-180">←</span>
          </>
        )}
      </span>
      <span data-pager-title className="mt-1 block leading-normal font-medium text-fg-strong">
        {post.title.split("·").flatMap((part, i) => (i === 0 ? [part] : ["·", <wbr key={i} />, part]))}
      </span>
    </IntentLink>
  );
}
