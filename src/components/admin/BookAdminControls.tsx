"use client";

import Link from "next/link";
import { useState } from "react";
import useIsAdmin from "@/hooks/useIsAdmin";
import { adminFetch, DEPLOY_NOTE, errorMessage } from "@/lib/admin/client";
import { BOOK_STATUS_LABEL, BOOK_STATUSES, type BookStatus } from "@/lib/book-categories";

/** The owner's tools on a book page: reading status, and writing, editing or deleting the review. Hidden for everyone else. */
export default function BookAdminControls({ slug, status: initial, hasReview }: { slug: string; status: BookStatus; hasReview: boolean }) {
  const admin = useIsAdmin();
  const [status, setStatus] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!admin) return null;

  const run = async (body: Record<string, unknown>, after?: () => void) => {
    setBusy(true);
    setMessage("");
    try {
      await adminFetch(`/api/admin/books/${slug}`, { method: "PATCH", body });
      after?.();
      setMessage(DEPLOY_NOTE);
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-accent/40 bg-accent-soft/40 p-4 text-sm">
      <p className="text-xs font-semibold text-accent">관리</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="읽기 상태" className="flex rounded-full border border-line bg-bg-elev p-0.5">
          {BOOK_STATUSES.map((key) => (
            <button
              key={key}
              type="button"
              disabled={busy}
              aria-pressed={status === key}
              onClick={() => status !== key && run({ status: key }, () => setStatus(key))}
              className={`min-h-11 rounded-full px-3 transition disabled:opacity-60 ${status === key ? "bg-accent font-medium text-accent-ink" : "text-muted hover:text-fg-strong"}`}
            >
              {BOOK_STATUS_LABEL[key]}
            </button>
          ))}
        </div>
        <Link href={`/admin/books/${slug}`} className="flex min-h-11 items-center rounded-lg border border-line bg-bg-elev px-4 text-fg transition hover:border-accent hover:text-accent">
          <span aria-hidden>✎</span> {hasReview ? "독후감 수정" : "독후감 쓰기"}
        </Link>
        {hasReview && (
          <button
            type="button"
            disabled={busy}
            onClick={() => confirm("이 책의 독후감을 삭제할까요?") && run({ review: "" })}
            className="flex min-h-11 items-center rounded-lg border border-line bg-bg-elev px-4 text-muted transition hover:border-red-500 hover:text-red-500 disabled:opacity-60"
          >
            독후감 삭제
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="mt-3 text-muted">
          {message}
        </p>
      )}
    </div>
  );
}
