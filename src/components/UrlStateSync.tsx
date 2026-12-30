"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { notifyUrlStateChange } from "@/hooks/useUrlState";

function SearchParamsSync() {
  const searchParams = useSearchParams();
  const key = searchParams?.toString() ?? "";
  useEffect(() => {
    notifyUrlStateChange();
  }, [key]);
  return null;
}

export default function UrlStateSync() {
  return (
    <Suspense fallback={null}>
      <SearchParamsSync />
    </Suspense>
  );
}
