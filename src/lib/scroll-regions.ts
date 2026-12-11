/** Boxes that scroll sideways when too wide: table wrappers and code blocks from markdown.ts, diagrams from MermaidDiagrams. */
const SCROLL_REGION = "[data-scroll-label]";

type ScrollBox = Pick<Element, "scrollWidth" | "clientWidth" | "getAttribute" | "setAttribute" | "removeAttribute"> & {
  ownerDocument: { activeElement: unknown };
};

/**
 * Region names must tell boxes apart, so a label that repeats gets a number in document order ("ts 코드 1", "ts 코드 2").
 * `name` builds the final name when the number belongs inside it rather than at the end ("표 1: 원칙, 내용").
 */
export function numberRepeatedLabels(
  labels: string[],
  name: (label: string, n?: number) => string = (label, n) => (n ? `${label} ${n}` : label),
): string[] {
  const total = new Map<string, number>();
  for (const label of labels) total.set(label, (total.get(label) ?? 0) + 1);
  const seen = new Map<string, number>();
  return labels.map((label) => {
    if (total.get(label) === 1) return name(label);
    const n = (seen.get(label) ?? 0) + 1;
    seen.set(label, n);
    return name(label, n);
  });
}

/**
 * Safari does not put a scroll box in the tab order on its own, so one that overflows becomes a named region there
 * and arrow keys can scroll it. A box that fits leaves the tab order, rather than adding a stop that scrolls nothing,
 * but not while it holds focus: that would drop focus to the body. watchScrollRegions re-syncs it once focus leaves.
 */
export function syncScrollRegion(el: ScrollBox) {
  const label = el.getAttribute("data-scroll-label");
  if (label && el.scrollWidth > el.clientWidth) {
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", label);
  } else if (el.ownerDocument.activeElement !== el) {
    el.removeAttribute("tabindex");
    el.removeAttribute("role");
    el.removeAttribute("aria-label");
  }
}

/**
 * Re-syncs every scroll box under `root` when it or its content resizes, when a diagram is drawn in, when a web font
 * finishes loading, or when focus leaves one. Returns the cleanup.
 */
export function watchScrollRegions(root: HTMLElement) {
  let frame = 0;
  const syncAll = () => {
    frame = 0;
    root.querySelectorAll(SCROLL_REGION).forEach(syncScrollRegion);
  };
  const schedule = () => {
    frame ||= requestAnimationFrame(syncAll);
  };
  const resizes = new ResizeObserver(schedule);
  const observeAll = () => {
    resizes.disconnect();
    for (const el of root.querySelectorAll(SCROLL_REGION)) {
      resizes.observe(el);
      // Content can outgrow a box whose own size stays put (a font swap, a diagram redrawn for the other theme)
      if (el.firstElementChild) resizes.observe(el.firstElementChild);
    }
  };
  const mutations = new MutationObserver(() => {
    observeAll();
    schedule();
  });
  mutations.observe(root, { childList: true, subtree: true });
  // A code line that grows when its font swaps in overflows its block without resizing it, so no observer sees it
  document.fonts.addEventListener("loadingdone", schedule);
  root.addEventListener("focusout", schedule);
  observeAll();
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    resizes.disconnect();
    mutations.disconnect();
    document.fonts.removeEventListener("loadingdone", schedule);
    root.removeEventListener("focusout", schedule);
  };
}
