import { describe, expect, it } from "vitest";
import { bookFormOf, isCreatedBook, isStoredBook } from "./book-form";

describe("bookFormOf", () => {
  it("shouldTurnEveryStoredFieldIntoFormText", () => {
    expect(
      bookFormOf({
        title: "리팩터링",
        author: "마틴 파울러",
        category: "개발",
        status: "read",
        rating: 4,
        finished: "2026-11-30",
        cover: "https://example.com/cover.jpg",
        review: "좋았다.",
        tags: ["refactoring"],
        sha: "abc",
      }),
    ).toEqual({
      title: "리팩터링",
      author: "마틴 파울러",
      category: "개발",
      status: "read",
      rating: "4",
      finished: "2026-11-30",
      cover: "https://example.com/cover.jpg",
      review: "좋았다.",
    });
  });

  it("shouldFillMissingFieldsWithTheEditorDefaults", () => {
    expect(bookFormOf({ title: "제목만", author: null })).toEqual({
      title: "제목만",
      author: "",
      category: "기타",
      status: "want",
      rating: "",
      finished: "",
      cover: "",
      review: "",
    });
  });

  it("shouldReadAnUnknownStatusAsWantLikeTheBookshelf", () => {
    expect(["reading", "read", "want", "done", "READ", "", 1, ["read"]].map((status) => bookFormOf({ status }).status)).toEqual([
      "reading",
      "read",
      "want",
      "want",
      "want",
      "want",
      "want",
      "want",
    ]);
  });
});

describe("book replies", () => {
  it("shouldAcceptAStoredBookOnlyWithItsSha", () => {
    expect(isStoredBook({ title: "리팩터링", sha: "abc" })).toBe(true);
    expect([{ title: "리팩터링" }, { sha: "" }, { sha: 1 }, [{ sha: "abc" }], null, "abc"].filter(isStoredBook)).toEqual([]);
  });

  it("shouldAcceptACreatedBookOnlyWithItsSlug", () => {
    expect(isCreatedBook({ slug: "ripaekteoring" })).toBe(true);
    expect([{}, { slug: "" }, { slug: 1 }, [{ slug: "a" }], null].filter(isCreatedBook)).toEqual([]);
  });
});
