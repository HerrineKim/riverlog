// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomeHeroHeader from "./HomeHeroHeader";

vi.mock("next/image", () => ({
  default: (props: ComponentProps<"img"> & { priority?: boolean }) => {
    const imageProps = { ...props };
    delete imageProps.priority;
    return createElement("img", imageProps);
  },
}));

function renderHeader(props: ComponentProps<typeof HomeHeroHeader>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(createElement(HomeHeroHeader, props)));
  return {
    container,
    unmount: () => act(() => root.unmount()),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomeHeroHeader", () => {
  it("renders the name as h1 with Instrument Serif when headline is absent", () => {
    const { container, unmount } = renderHeader({
      nickname: "River",
      author: "Hyerin Kim",
      headline: "",
      role: "Staff Engineer · Taply",
      photo: "/images/profile.jpg",
    });

    const h1s = container.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    const h1 = h1s[0]!;
    expect(h1.textContent).toBe("River · Hyerin Kim");
    expect(h1.className).toContain("font-display");
    expect(h1.className).toContain("font-normal");

    const authorSpan = h1.querySelector("span");
    expect(authorSpan).not.toBeNull();
    expect(authorSpan?.className).toContain("font-normal");
    expect(authorSpan?.className).toContain("text-muted");

    expect(container.textContent).toContain("Staff Engineer · Taply");
    unmount();
  });

  it("renders headline as h1 and keeps font-normal on the author span when headline is present", () => {
    const { container, unmount } = renderHeader({
      nickname: "River",
      author: "Hyerin Kim",
      headline: "Building reliable web products",
      role: "Staff Engineer · Taply",
      photo: "/images/profile.jpg",
    });

    const h1s = container.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    const h1 = h1s[0]!;
    expect(h1.textContent).toBe("Building reliable web products");
    expect(h1.className).toContain("font-display");

    const nameParagraph = container.querySelector("p");
    expect(nameParagraph).not.toBeNull();
    expect(nameParagraph?.textContent).toBe("River · Hyerin Kim");
    expect(nameParagraph?.className).toContain("font-semibold");

    const authorSpan = nameParagraph?.querySelector("span");
    expect(authorSpan).not.toBeNull();
    expect(authorSpan?.className).toContain("font-normal");
    expect(authorSpan?.className).toContain("text-muted");

    unmount();
  });
});
