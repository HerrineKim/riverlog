export function groupPostsByYear<T extends { date: string }>(posts: T[]): { year: string; posts: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const post of posts) {
    const year = /^\d{4}/.test(post.date) ? post.date.slice(0, 4) : "기타";
    const list = groups.get(year);
    if (list) list.push(post);
    else groups.set(year, [post]);
  }
  return [...groups.entries()].map(([year, items]) => ({ year, posts: items }));
}

export function collectBlogTags(posts: { tags: string[] }[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "ko"));
}

export function adjacentPosts<T extends { slug: string }>(posts: T[], slug: string): { prev?: T; next?: T } {
  const index = posts.findIndex((p) => p.slug === slug);
  if (index < 0) return {};
  return {
    prev: posts[index + 1],
    next: posts[index - 1],
  };
}
