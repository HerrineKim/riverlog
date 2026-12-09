import { describe, expect, it } from "vitest";
import { isRecord } from "./guards";

describe("isRecord", () => {
  it("shouldAcceptOnlyJsonObjects", () => {
    expect([{}, { a: 1 }, Object.create(null)].every(isRecord)).toBe(true);
    expect([null, undefined, [], ["a"], "{}", 1, true].filter(isRecord)).toEqual([]);
  });
});
