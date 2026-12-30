"use client";

import { useCallback, useSyncExternalStore } from "react";

const CHANGE_EVENT = "riverlog:url-state";

let patchCount = 0;
let internalReplace = false;
let origPushState: History["pushState"] | null = null;
let origReplaceState: History["replaceState"] | null = null;

function notifyIfSearchChanged(prevSearch: string) {
  if (!internalReplace && window.location.search !== prevSearch) {
    queueMicrotask(() => window.dispatchEvent(new Event(CHANGE_EVENT)));
  }
}

function installHistoryPatch() {
  if (patchCount++ > 0) return;
  origPushState = window.history.pushState.bind(window.history);
  origReplaceState = window.history.replaceState.bind(window.history);
  window.history.pushState = (...args) => {
    const prevSearch = window.location.search;
    origPushState!(...args);
    notifyIfSearchChanged(prevSearch);
  };
  window.history.replaceState = (...args) => {
    const prevSearch = window.location.search;
    origReplaceState!(...args);
    notifyIfSearchChanged(prevSearch);
  };
}

function uninstallHistoryPatch() {
  if (--patchCount > 0) return;
  if (origPushState) window.history.pushState = origPushState;
  if (origReplaceState) window.history.replaceState = origReplaceState;
  origPushState = null;
  origReplaceState = null;
}

function subscribe(onChange: () => void) {
  installHistoryPatch();
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
    uninstallHistoryPatch();
  };
}

/**
 * One query param as state, so filtered views can be shared as links. The static page renders `fallback`
 * (no Suspense boundary, so the full list stays in the HTML) and the browser picks up the URL on hydration.
 * Changes replace the history entry: filters are not pages to step back through.
 */
export default function useUrlState(key: string, fallback: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(location.search).get(key) ?? fallback,
    () => fallback,
  );
  const set = useCallback(
    (next: string) => {
      const params = new URLSearchParams(location.search);
      if (next === fallback) params.delete(key);
      else params.set(key, next);
      const search = params.toString();
      internalReplace = true;
      try {
        window.history.replaceState(null, "", `${location.pathname}${search ? `?${search}` : ""}${location.hash}`);
      } finally {
        internalReplace = false;
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [key, fallback],
  );
  return [value, set] as const;
}
