"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * For a filter bar pinned under the site header: keeps `--sticky-bar` on the bar's parent equal to the bar's height,
 * for the `below-sticky-bar` utility on the content beside it. The bar wraps to more rows on narrow screens,
 * so the height is measured rather than assumed.
 */
export default function useStickyBarOffset<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // A layout effect, so the height is set before Next.js scrolls to a #hash in its own (parent) layout effect
  useLayoutEffect(() => {
    const bar = ref.current;
    const host = bar?.parentElement;
    if (!bar || !host) return;
    const update = () => host.style.setProperty("--sticky-bar", `${bar.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      host.style.removeProperty("--sticky-bar");
    };
  }, []);
  return ref;
}
