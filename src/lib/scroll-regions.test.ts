import { afterEach, describe, expect, it, vi } from "vitest";
import { numberRepeatedLabels, syncScrollRegion, watchScrollRegions } from "./scroll-regions";

function box(scrollWidth: number, clientWidth: number, attrs: Record<string, string>, { focused = false } = {}) {
  const map = new Map(Object.entries(attrs));
  const ownerDocument: { activeElement: unknown } = { activeElement: null };
  const el = {
    scrollWidth,
    clientWidth,
    ownerDocument,
    getAttribute: (name: string) => map.get(name) ?? null,
    setAttribute: (name: string, value: string) => void map.set(name, value),
    removeAttribute: (name: string) => void map.delete(name),
    attrs: () => Object.fromEntries(map),
  };
  if (focused) ownerDocument.activeElement = el;
  return el;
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

  it("shouldKeepAFocusedBoxInTheTabOrderWhenItStopsOverflowing", () => {
    const region = { "data-scroll-label": "ts 코드", tabindex: "0", role: "region", "aria-label": "ts 코드" };
    const el = box(360, 360, region, { focused: true });
    syncScrollRegion(el);
    expect(el.attrs()).toEqual(region);
  });
});

describe("watchScrollRegions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function watch(el: ReturnType<typeof box>) {
    const fonts = new EventTarget();
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("document", { fonts });
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("MutationObserver", class { observe() {} disconnect() {} });
    const root = Object.assign(new EventTarget(), { querySelectorAll: () => [el] });
    const stop = watchScrollRegions(root as unknown as HTMLElement);
    const flush = () => frames.splice(0).forEach((cb) => cb(0));
    flush();
    return { fonts, root, stop, flush };
  }

  it("shouldResyncWhenAWebFontFinishesLoading", () => {
    const el = box(360, 360, { "data-scroll-label": "ts 코드" });
    const { fonts, flush } = watch(el);
    el.scrollWidth = 535;
    fonts.dispatchEvent(new Event("loadingdone"));
    flush();
    expect(el.attrs()).toMatchObject({ tabindex: "0", role: "region" });
  });

  it("shouldStopListeningForFontsAfterCleanup", () => {
    const el = box(360, 360, { "data-scroll-label": "ts 코드" });
    const { fonts, stop, flush } = watch(el);
    stop();
    el.scrollWidth = 535;
    fonts.dispatchEvent(new Event("loadingdone"));
    flush();
    expect(el.attrs()).toEqual({ "data-scroll-label": "ts 코드" });
  });

  it("shouldTakeABoxThatStoppedOverflowingOutOfTheTabOrderOnceFocusLeavesIt", () => {
    const el = box(535, 360, { "data-scroll-label": "ts 코드" }, { focused: true });
    const { fonts, root, flush } = watch(el);
    el.scrollWidth = 360;
    fonts.dispatchEvent(new Event("loadingdone"));
    flush();
    expect(el.attrs()).toMatchObject({ tabindex: "0" });
    el.ownerDocument.activeElement = null;
    root.dispatchEvent(new Event("focusout"));
    flush();
    expect(el.attrs()).toEqual({ "data-scroll-label": "ts 코드" });
  });
});

describe("numberRepeatedLabels", () => {
  it("shouldNumberOnlyTheLabelsThatRepeatInDocumentOrder", () => {
    expect(numberRepeatedLabels(["ts 코드", "bash 코드", "ts 코드", "다이어그램"])).toEqual(["ts 코드 1", "bash 코드", "ts 코드 2", "다이어그램"]);
  });

  it("shouldLetTheCallerPlaceTheNumberInsideTheName", () => {
    const table = (headers: string, n?: number) => `표${n ? ` ${n}` : ""}: ${headers}`;
    expect(numberRepeatedLabels(["원칙, 내용", "항목, 설명", "원칙, 내용"], table)).toEqual(["표 1: 원칙, 내용", "표: 항목, 설명", "표 2: 원칙, 내용"]);
  });
});
