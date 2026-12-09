import { describe, expect, it } from "vitest";
import { isRecord, isStringArray } from "./guards";

describe("isRecord", () => {
  it("shouldAcceptOnlyJsonObjects", () => {
    expect([{}, { a: 1 }, Object.create(null)].every(isRecord)).toBe(true);
    expect([null, undefined, [], ["a"], "{}", 1, true].filter(isRecord)).toEqual([]);
  });
});

describe("isStringArray", () => {
  it("shouldAcceptOnlyArraysOfStrings", () => {
    expect([[], ["a", ""]].every(isStringArray)).toBe(true);
    expect([["a", 1], [null], "a", { 0: "a" }, null].filter(isStringArray)).toEqual([]);
  });
});
