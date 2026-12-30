import type { Metadata } from "next";
import BlogList from "@/components/blog/BlogList";
import SiteFooter from "@/components/SiteFooter";
import { collectBlogTags, getAllPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Blog", description: "River가 개발하며 겪고 배운 것을 적은 글", path: "/blog" });

export default function BlogIndex() {
  const allPosts = getAllPosts();
  const posts = allPosts.map(({ slug, title, date, description, tags, readingMinutes }) => ({
    slug,
    title,
    date,
    description,
    tags,
    readingMinutes,
  }));
  const tags = collectBlogTags(posts);

  return (
    <>
      <main className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
        <h1 className="text-4xl font-bold tracking-tight text-fg-strong sm:text-5xl">글</h1>
        <p className="mt-4 text-muted">생각과 회고, 만들면서 배운 것들.</p>
        <BlogList posts={posts} tags={tags} />
      </main>
      <SiteFooter />
    </>
  );
}
