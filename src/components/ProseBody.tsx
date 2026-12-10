"use client";

import { useEffect, useRef } from "react";
import { watchScrollRegions } from "@/lib/scroll-regions";

/** Rendered markdown whose too-wide tables, code blocks and diagrams can be scrolled from the keyboard. */
export default function ProseBody({ html, className }: { html: string; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? watchScrollRegions(ref.current) : undefined), []);
  return <div ref={ref} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
