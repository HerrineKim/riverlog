import { beforeEach, describe, expect, it, vi } from "vitest";
import { excerptOf } from "./markdown";

type Entry = { file: string; slug: string; data: Record<string, unknown>; content: string };

const state = vi.hoisted(() => ({ entries: [] as Entry[] }));

vi.mock("./vault", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./vault")>()),
  readSection: () => state.entries,
  cachedRead: <T>(read: () => T) => read,
}));

const { getAllPosts, groupPostsByYear, collectBlogTags, adjacentPosts } = await import("./blog");

const post = (file: string, data: Record<string, unknown> = {}, content = "본문") => ({
  file,
  slug: file.replace(/\.md$/, ""),
  data,
  content,
});

beforeEach(() => {
  state.entries = [];
});

describe("getAllPosts", () => {
  it("shouldListNewestPostsFirstByDate", () => {
    state.entries = [
      post("a.md", { date: "2026-01-02" }),
      post("b.md", { date: "2026-03-01" }),
      post("c.md", { date: "2025-12-31" }),
    ];

    expect(getAllPosts().map((p) => p.slug)).toEqual(["b", "a", "c"]);
  });

  it("shouldSortByCalendarDayWhenFrontmatterWritesTheDateWithoutQuotes", () => {
    state.entries = [
      post("old.md", { date: new Date("2025-12-31T00:00:00Z") }),
      post("new.md", { date: new Date("2026-01-02T00:00:00Z") }),
    ];

    const posts = getAllPosts();

    expect(posts.map((p) => p.slug)).toEqual(["new", "old"]);
    expect(posts[0]?.date).toBe("2026-01-02");
  });

  it("shouldPutPostsWithoutADateLast", () => {
    state.entries = [post("undated.md"), post("dated.md", { date: "2026-01-01" })];

    expect(getAllPosts().map((p) => p.slug)).toEqual(["dated", "undated"]);
  });

  it("shouldEstimateReadingMinutesFromSixHundredCharactersPerMinuteWithAtLeastOne", () => {
    state.entries = [
      post("empty.md", {}, ""),
      post("short.md", {}, "가".repeat(299)),
      post("exact.md", {}, "가".repeat(1200)),
      post("long.md", {}, "가".repeat(3000)),
    ];

    const minutes = Object.fromEntries(getAllPosts().map((p) => [p.slug, p.readingMinutes]));

    expect(minutes).toEqual({ empty: 1, short: 1, exact: 2, long: 5 });
  });

  it("shouldUseTheWrittenDescriptionWhenThereIsOne", () => {
    state.entries = [post("a.md", { description: "직접 쓴 요약" }, "## 제목\n\n긴 본문")];

    expect(getAllPosts()[0]?.description).toBe("직접 쓴 요약");
  });

  it("shouldFallBackToAnExcerptOfTheBodyWhenTheDescriptionIsMissing", () => {
    const content = "## 제목\n\n첫 문단이다.";
    state.entries = [post("a.md", {}, content)];

    const description = getAllPosts()[0]?.description;

    expect(description).toBe(excerptOf(content));
    expect(description).not.toContain("#");
  });

  it("shouldUseTheFileNameAsTitleAndAnEmptyDateWhenFrontmatterHasNeither", () => {
    state.entries = [post("plain.md")];

    expect(getAllPosts()[0]).toMatchObject({ title: "plain.md", date: "" });
  });

  it("shouldKeepTagsOnlyWhenTheyAreAList", () => {
    state.entries = [post("a.md", { tags: ["react", "css"] }), post("b.md", { tags: "react" })];

    const tags = Object.fromEntries(getAllPosts().map((p) => [p.slug, p.tags]));

    expect(tags).toEqual({ a: ["react", "css"], b: [] });
  });
});

describe("groupPostsByYear", () => {
  it("shouldGroupNewestFirstPostsByYearWithUndatedLast", () => {
    const posts = [
      { slug: "p1", date: "2026-03-01" },
      { slug: "p2", date: "2026-01-15" },
      { slug: "p3", date: "2024-11-20" },
      { slug: "p4", date: "" },
    ];

    expect(groupPostsByYear(posts)).toEqual([
      { year: "2026", posts: [posts[0], posts[1]] },
      { year: "2024", posts: [posts[2]] },
      { year: "기타", posts: [posts[3]] },
    ]);
  });
});

describe("collectBlogTags", () => {
  it("shouldCountAndSortTagsByFrequencyThenKoreanOrder", () => {
    const posts = [
      { tags: ["회고", "SSAFY"] },
      { tags: ["회고", "커리어"] },
      { tags: ["SSAFY", "가나다"] },
    ];

    expect(collectBlogTags(posts)).toEqual([
      { tag: "회고", count: 2 },
      { tag: "SSAFY", count: 2 },
      { tag: "가나다", count: 1 },
      { tag: "커리어", count: 1 },
    ]);
  });
});

describe("adjacentPosts", () => {
  it("shouldReturnOlderAsPrevAndNewerAsNextFromNewestFirstList", () => {
    state.entries = [
      post("oldest.md", { date: "2024-01-01" }),
      post("middle.md", { date: "2025-01-01" }),
      post("newest.md", { date: "2026-01-01" }),
    ];

    const all = getAllPosts();
    expect(adjacentPosts(all, "newest")).toEqual({ prev: all[1], next: undefined });
    expect(adjacentPosts(all, "middle")).toEqual({ prev: all[2], next: all[0] });
    expect(adjacentPosts(all, "oldest")).toEqual({ prev: undefined, next: all[1] });
    expect(adjacentPosts(all, "missing")).toEqual({ prev: undefined, next: undefined });
  });
});
