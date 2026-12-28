import { afterEach, describe, expect, it, vi } from "vitest";
import { dateText, slugify } from "./vault";

describe("dateText", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("shouldKeepTheCalendarDayOfAnUnquotedFrontmatterDate", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    expect(dateText(new Date("2026-01-02T00:00:00Z"))).toBe("2026-01-02");
  });

  it("shouldReturnAQuotedFrontmatterDateAsWritten", () => {
    expect(dateText("2026-01-02")).toBe("2026-01-02");
  });

  it("shouldReturnAnEmptyStringWhenThereIsNoDate", () => {
    expect(dateText(undefined)).toBe("");
  });
});

describe("slugify", () => {
  it("shouldLowercaseAndJoinWordsWithHyphens", () => {
    expect(slugify("Django Admin")).toBe("django-admin");
  });

  it("shouldDropTheMarkdownExtension", () => {
    expect(slugify("basics.md")).toBe("basics");
  });

  it("shouldReplaceUrlUnsafeCharactersWithHyphens", () => {
    expect(slugify("Q&A: 질문?")).toBe("q-a-질문");
  });

  it("shouldTurnUnderscoresAndDotsIntoHyphens", () => {
    expect(slugify("data_structure.v2")).toBe("data-structure-v2");
  });
});
