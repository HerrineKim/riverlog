"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";

// Public links wait for intent to conserve the Fast Origin Transfer budget.
export default function IntentLink({ onPointerEnter, onPointerLeave, onFocus, onTouchStart, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [intent, setIntent] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Link
      {...props}
      prefetch={intent ? null : false}
      onPointerEnter={(e) => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setIntent(true), 100);
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        window.clearTimeout(timer.current);
        onPointerLeave?.(e);
      }}
      onFocus={(e) => {
        setIntent(true);
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        setIntent(true);
        onTouchStart?.(e);
      }}
    />
  );
}
