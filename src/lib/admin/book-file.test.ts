import { describe, expect, it } from "vitest";
import { parseBookInput } from "./book-file";

describe("parseBookInput", () => {
  it("shouldRejectABodyThatIsNotAnObject", () => {
    expect(parseBookInput(null)).toBe("잘못된 요청입니다.");
    expect(parseBookInput("title")).toBe("잘못된 요청입니다.");
  });

  it("shouldRejectAnArrayBodyEvenForAPartialPatch", () => {
    expect(parseBookInput([], true)).toBe("잘못된 요청입니다.");
    expect(parseBookInput([{ title: "책" }])).toBe("잘못된 요청입니다.");
  });

  it("shouldTrimTextFieldsAndNormalizeReviewLineEndings", () => {
    expect(
      parseBookInput({ title: "  책  ", author: " 저자 ", category: "개발", status: "read", rating: "4", finished: "2026-12-01", cover: "https://example.com/c.jpg", review: " 첫 줄\r\n둘째 줄 " }),
    ).toEqual({ title: "책", author: "저자", category: "개발", status: "read", rating: 4, finished: "2026-12-01", cover: "https://example.com/c.jpg", review: "첫 줄\n둘째 줄" });
  });

  it("shouldReportTheFirstInvalidTextFieldByName", () => {
    expect(parseBookInput({ title: 1, author: 2 })).toBe("title 값이 올바르지 않습니다.");
    expect(parseBookInput({ title: "책", category: "가".repeat(51) })).toBe("category 값이 올바르지 않습니다.");
  });

  it("shouldRejectANonStringOrOverlongReview", () => {
    expect(parseBookInput({ title: "책", review: 3 })).toBe("독후감이 너무 깁니다.");
    expect(parseBookInput({ title: "책", review: "가".repeat(200_001) })).toBe("독후감이 너무 깁니다.");
  });

  it("shouldAcceptOnlyKnownReadingStatuses", () => {
    expect(parseBookInput({ title: "책", status: "want" })).toEqual({ title: "책", status: "want" });
    expect(parseBookInput({ title: "책", status: "done" })).toBe("상태 값이 올바르지 않습니다.");
    expect(parseBookInput({ title: "책", status: 1 })).toBe("상태 값이 올바르지 않습니다.");
  });

  it("shouldCheckTextFieldsThenReviewThenStatus", () => {
    expect(parseBookInput({ title: 1, review: 3, status: "x" })).toBe("title 값이 올바르지 않습니다.");
    expect(parseBookInput({ title: "책", review: 3, status: "x" })).toBe("독후감이 너무 깁니다.");
    expect(parseBookInput({ title: "책", review: "좋다", status: "x", rating: 9 })).toBe("상태 값이 올바르지 않습니다.");
  });

  it("shouldRequireATitleUnlessThePatchIsPartial", () => {
    expect(parseBookInput({ status: "read" })).toBe("제목을 입력하세요.");
    expect(parseBookInput({ status: "read" }, true)).toEqual({ status: "read" });
  });
});
