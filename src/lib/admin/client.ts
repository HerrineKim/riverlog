const REQUEST_FAILED = "요청에 실패했습니다";

function serverMessage(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null || !("error" in data)) return undefined;
  return typeof data.error === "string" && data.error !== "" ? data.error : undefined;
}

/** Browser-side calls to the admin API; throws the server's message on failure. */
export async function adminFetch<T = unknown>(url: string, init: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init.method,
    headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data: unknown = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(serverMessage(data) ?? `${REQUEST_FAILED} (${res.status}).`);
  return data as T;
}

/** `catch` receives any thrown value; one without a usable message would otherwise leave the error line blank. */
export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message !== "" ? error.message : `${REQUEST_FAILED}.`;
}

export const DEPLOY_NOTE = "저장했습니다. 사이트에 반영되기까지 3~4분 걸립니다.";
