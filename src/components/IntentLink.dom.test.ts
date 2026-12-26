// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import IntentLink from "./IntentLink";

vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: ComponentProps<"a"> & { prefetch?: boolean | null }) =>
    createElement("a", { ...props, "data-prefetch": String(prefetch) }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(["pointerover", "focusin", "touchstart"])("enables prefetch on %s intent", (event) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(createElement(IntentLink, { href: "/books" }, "Books")));
  const link = container.querySelector("a");
  if (!link) throw new Error("Missing link");
  const send = (type: string) => act(() => { link.dispatchEvent(new Event(type, { bubbles: true })); });
  const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  expect(link.dataset.prefetch).toBe("false");
  send(event);
  if (event === "pointerover") {
    tick(99);
    expect(link.dataset.prefetch).toBe("false");
    send("pointerout");
    tick(100);
    expect(link.dataset.prefetch).toBe("false");
    send(event);
    tick(100);
  }
  expect(link.dataset.prefetch).toBe("null");
  act(() => root.unmount());
});

it("cancels pending pointer intent on unmount", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(createElement(IntentLink, { href: "/books" }, "Books")));
  act(() => {
    container.querySelector("a")?.dispatchEvent(new Event("pointerover", { bubbles: true }));
  });
  expect(vi.getTimerCount()).toBe(1);
  act(() => root.unmount());
  expect(vi.getTimerCount()).toBe(0);
});
