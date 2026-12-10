import { describe, expect, it } from "vitest";
import { syncScrollRegion } from "./scroll-regions";

function box(scrollWidth: number, clientWidth: number, attrs: Record<string, string>) {
  const map = new Map(Object.entries(attrs));
  return {
    scrollWidth,
    clientWidth,
    getAttribute: (name: string) => map.get(name) ?? null,
    setAttribute: (name: string, value: string) => void map.set(name, value),
    removeAttribute: (name: string) => void map.delete(name),
    attrs: () => Object.fromEntries(map),
  };
}

describe("syncScrollRegion", () => {
  it("shouldMakeAnOverflowingBoxANamedFocusableRegion", () => {
    const el = box(535, 360, { "data-scroll-label": "표: 원칙, 내용" });
    syncScrollRegion(el);
    expect(el.attrs()).toEqual({ "data-scroll-label": "표: 원칙, 내용", tabindex: "0", role: "region", "aria-label": "표: 원칙, 내용" });
  });

  it("shouldTakeABoxThatFitsOutOfTheTabOrder", () => {
    const el = box(360, 360, { "data-scroll-label": "ts 코드", tabindex: "0", role: "region", "aria-label": "ts 코드" });
    syncScrollRegion(el);
    expect(el.attrs()).toEqual({ "data-scroll-label": "ts 코드" });
  });
});
