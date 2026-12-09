"use client";

import { useEffect, useState } from "react";
import { isRecord } from "@/lib/guards";

/** Pages are static, so whether the owner is signed in is only known in the browser. */
export default function useIsAdmin(): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then((r): Promise<unknown> | null => (r.ok ? r.json() : null))
      .then((d) => alive && setAdmin(isRecord(d) && d.admin === true))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return admin;
}
