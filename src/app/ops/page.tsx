import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { OpsDashboard } from "@/components/ops/OpsDashboard";
import { OpsLoginForm } from "@/components/ops/OpsLoginForm";
import {
  getCookieConfig,
  isOpsAuthConfigured,
  isSecureRequestHeaders,
  verifySessionToken,
} from "@/lib/ops/auth";
import { getOpsStore } from "@/lib/ops/store";
import { buildOpsDashboardModel } from "@/lib/ops/view-model";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ops",
  robots: { index: false, follow: false },
};

export default async function OpsPage() {
  if (!isOpsAuthConfigured()) {
    return <OpsLoginForm disabled />;
  }

  const reqHeaders = await headers();
  const isSecure = isSecureRequestHeaders(reqHeaders);
  const cookieName = getCookieConfig(isSecure).name;
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;

  if (!verifySessionToken(token)) {
    return <OpsLoginForm />;
  }

  const store = getOpsStore();
  const [macbookResult, macMiniResult] = await Promise.all([
    store.readHost("macbook"),
    store.readHost("mac-mini"),
  ]);

  const model = buildOpsDashboardModel(macbookResult, macMiniResult);
  return <OpsDashboard model={model} />;
}
