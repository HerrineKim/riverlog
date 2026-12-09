import { describe, expect, it } from "vitest";
import { parseNoteDates } from "./knowledge";

describe("parseNoteDates", () => {
  it("shouldKeepEveryNoteWithBothDates", () => {
    const dates = { "AI-Data.md": { created: "2026-10-11T22:24:49+09:00", updated: "2026-11-26T19:03:01+09:00" } };
    expect(parseNoteDates(dates)).toEqual(dates);
  });

  it("shouldDropEntriesThatAreNotNoteDates", () => {
    expect(
      parseNoteDates({
        "a.md": { created: "2026-10-11T22:24:49+09:00", updated: "2026-11-26T19:03:01+09:00" },
        "b.md": { created: "2026-10-11T22:24:49+09:00" },
        "c.md": { created: 1, updated: 2 },
        "d.md": "2026-10-11",
        "e.md": null,
      }),
    ).toEqual({ "a.md": { created: "2026-10-11T22:24:49+09:00", updated: "2026-11-26T19:03:01+09:00" } });
  });

  it("shouldReadAnythingButAnObjectAsNoDates", () => {
    expect([null, [], "x", 1].map(parseNoteDates)).toEqual([{}, {}, {}, {}]);
  });
});
