"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function OpsLogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    if (pending) return;
    setPending(true);
    try {
      await fetch("/api/ops/auth/logout", { method: "POST" });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className="min-h-11 shrink-0 rounded-lg border border-control bg-bg-elev px-3.5 py-2 text-sm font-medium text-fg transition hover:border-accent hover:text-fg-strong disabled:opacity-60"
    >
      {pending ? "나가는 중..." : "로그아웃"}
    </button>
  );
}
