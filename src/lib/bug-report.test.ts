import { describe, expect, it } from "vitest";
import { titleValidity } from "./bug-report";

describe("titleValidity", () => {
  it("shouldAskForASummaryWhenTheTitleIsEmptyOrOnlySpaces", () => {
    expect(titleValidity("")).toBe("한 줄 요약을 적어 주세요.");
    expect(titleValidity("  \t")).toBe("한 줄 요약을 적어 주세요.");
  });

  it("shouldAcceptATitleWithText", () => {
    expect(titleValidity(" 검색이 안 돼요 ")).toBe("");
  });
});
