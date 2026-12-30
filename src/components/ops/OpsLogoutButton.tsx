"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function OpsLogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const [failed, setFailed] = useState(false);
  async function handleLogout() {
    if (pending) return;
    setPending(true);
    try {
      setFailed(false);
      const response = await fetch("/api/ops/auth/logout", { method: "POST" });
      if (response.ok) router.refresh();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={pending}
        className="min-h-11 shrink-0 rounded-lg border border-control bg-bg-elev px-3.5 py-2 text-sm font-medium text-fg transition hover:border-accent hover:text-fg-strong disabled:opacity-60"
      >
        {pending ? "나가는 중..." : "로그아웃"}
      </button>
      {failed && (
        <p role="alert" className="text-xs text-danger">
          로그아웃하지 못했습니다. 다시 시도하세요.
        </p>
      )}
    </div>
  );
}
