"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { TocItem } from "@/lib/markdown";

/** Id of the last heading scrolled past the top of the viewport. */
function useActiveHeading(items: TocItem[], bar?: RefObject<HTMLDivElement | null>) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const headings = items.map((t) => document.getElementById(t.id)).filter((el): el is HTMLElement => !!el);
    if (!headings.length) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const threshold = 120 + (bar?.current?.offsetHeight ?? 0);
        const passed = headings.filter((h) => h.getBoundingClientRect().top < threshold);
        setActive(passed.at(-1)?.id);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
    };
  }, [items, bar]);
  return active;
}

function TocList({ items, active, onNavigate }: { items: TocItem[]; active?: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1.5 border-l border-line">
      {items.map((t) => (
        <li key={t.id} className={t.depth === 3 ? "pl-6" : "pl-3"}>
          <a
            href={`#${t.id}`}
            onClick={onNavigate}
            aria-current={active === t.id ? "location" : undefined}
            className={`-ml-px block leading-snug transition hover:text-accent pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center ${
              active === t.id ? "font-medium text-accent" : "text-muted"
            }`}
          >
            {t.text}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Toc({ items }: { items: TocItem[] }) {
  const active = useActiveHeading(items);
  if (items.length < 2) return null;
  return (
    <nav aria-label="목차" className="text-sm">
      <p className="mb-3 text-xs font-semibold text-muted">이 글의 목차</p>
      <TocList items={items} active={active} />
    </nav>
  );
}

/** Collapsed table of contents for screens where the sidebar is hidden. */
export function MobileToc({ items, className = "" }: { items: TocItem[]; className?: string }) {
  const [open, setOpen] = useState(false);
  if (items.length < 2) return null;
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className={`group rounded-xl border border-line bg-bg-elev text-sm ${className}`}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium text-fg [&::-webkit-details-marker]:hidden">
        목차
        <span className="ml-auto text-xs font-normal text-muted">{items.length}개 항목</span>
        <svg viewBox="0 0 16 16" className="size-3 text-muted transition group-open:rotate-180" fill="currentColor" aria-hidden>
          <path d="M3.5 6 8 10.5 12.5 6z" />
        </svg>
      </summary>
      <nav aria-label="목차" className="px-4 pb-4">
        <TocList items={items} onNavigate={() => setOpen(false)} />
      </nav>
    </details>
  );
}

export function NoteSheet({ items, children }: { items: TocItem[]; children?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [connections, setConnections] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const active = useActiveHeading(items, bar);
  const close = () => ref.current?.close();
  function open(showConnections: boolean) {
    setConnections(showConnections);
    ref.current?.showModal();
  }

  return (
    <div ref={bar} className="sticky [@media(scripting:none)]:hidden top-[calc(3.5rem+1px)] z-30 -mt-8 mb-6 flex [&>button+button]:border-l [&>button+button]:border-line border-b border-line bg-bg text-sm xl:hidden">
      {items.length >= 2 && (
        <button type="button" aria-haspopup="dialog" className="min-h-11 flex-1 font-semibold hover:text-accent" onClick={() => open(false)}>
          목차
        </button>
      )}
      {children && (
        <button type="button" aria-haspopup="dialog" className="min-h-11 flex-1 font-semibold hover:text-accent" onClick={() => open(true)}>
          연결된 노트
        </button>
      )}
      <dialog
        ref={ref}
        aria-labelledby="note-sheet-title"
        onClick={(e) => e.target === e.currentTarget && close()}
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[80dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-bg-elev p-0 text-fg backdrop:bg-black/50"
      >
        <div className="px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-line" />
          <div className="mt-2 flex items-center justify-between">
            <h2 id="note-sheet-title" className="text-base font-bold text-fg-strong">
              {connections ? "연결된 노트" : "목차"}
            </h2>
            <button type="button" onClick={close} className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted hover:text-fg-strong">
              <span className="sr-only">닫기</span>
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {connections ? (
            <div className="mt-3" onClick={(e) => e.target instanceof Element && e.target.closest("a") && close()}>
              {children}
            </div>
          ) : (
            <nav aria-label="목차" className="mt-3 text-sm">
              <TocList items={items} active={active} onNavigate={close} />
            </nav>
          )}
        </div>
      </dialog>
    </div>
  );
}
