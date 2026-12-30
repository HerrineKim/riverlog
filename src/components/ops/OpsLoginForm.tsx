"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function OpsLoginForm({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (disabled || pending) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/ops/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setPassword("");
        router.refresh();
        return;
      }
      if (res.status === 429) {
        setError("로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.");
      } else if (res.status === 503) {
        setError("서버의 인증 설정을 확인하세요.");
      } else if (res.status === 401) {
        setError("비밀번호가 맞지 않습니다.");
      } else {
        setError("로그인하지 못했습니다. 잠시 후 다시 시도하세요.");
      }
    } catch {
      setError("요청을 보내지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
      <section className="w-full rounded-2xl border border-line bg-bg-elev p-6">
        <h1 className="text-lg font-semibold text-fg-strong">운영 대시보드 로그인</h1>
        <p className="mt-1 text-sm text-muted">
          개인 기기 자동화와 설정 현황을 확인하는 비공개 화면입니다.
        </p>

        {disabled ? (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-danger/40 bg-bg-sunken px-3 py-2.5 text-sm text-danger"
          >
            로그인하려면 비밀번호는 16자 이상, 세션 서명 키는 32자 이상으로 설정해야 합니다.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="ops-password" className="block text-sm font-medium text-fg">
                비밀번호
              </label>
              <input
                id="ops-password"
                name="password"
                type="password"
                required
                minLength={16}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-bg px-3 py-2 text-sm text-fg placeholder:text-muted pointer-coarse:text-base"
                placeholder="16자 이상 비밀번호"
              />
            </div>

            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={pending}
              className="min-h-11 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "확인 중..." : "로그인"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
