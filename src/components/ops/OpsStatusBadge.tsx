import type { AutomationKind, RunResult, SourceId, SyncResult } from "@/lib/ops/contract";

export function resultMeta(result: RunResult | null): {
  symbol: string;
  label: string;
  className: string;
} {
  switch (result) {
    case "success":
      return {
        symbol: "●",
        label: "성공",
        className: "border-accent/40 bg-accent-soft text-accent",
      };
    case "failed":
      return {
        symbol: "✕",
        label: "실패",
        className: "border-danger/60 bg-bg-sunken text-danger",
      };
    case "running":
      return {
        symbol: "◎",
        label: "실행 중",
        className: "border-accent/70 bg-accent-soft text-fg-strong",
      };
    case "started":
      return {
        symbol: "◐",
        label: "시작만 확인",
        className: "border-dashed border-control bg-bg-sunken text-fg",
      };
    case "skipped":
      return {
        symbol: "⊘",
        label: "건너뜀",
        className: "border-dotted border-control bg-bg-sunken text-muted",
      };
    case "unknown":
      return {
        symbol: "?",
        label: "결과 불명",
        className: "border-line bg-bg-sunken text-muted",
      };
    case null:
      return {
        symbol: "—",
        label: "기록 없음",
        className: "border-line bg-bg-sunken text-muted",
      };
  }
}

export function sourceLabel(source: SourceId): string {
  switch (source) {
    case "orca":
      return "Orca";
    case "launchd":
      return "launchd";
    case "github-actions":
      return "GitHub Actions";
    case "claude-scheduled":
      return "Claude 예약";
  }
}

export function kindLabel(kind: AutomationKind): string {
  switch (kind) {
    case "recurring":
      return "정기";
    case "once":
      return "일회성";
    case "event":
      return "이벤트";
    case "always-on":
      return "상시 실행";
  }
}

export function syncResultMeta(result: SyncResult): {
  symbol: string;
  label: string;
  className: string;
} {
  switch (result) {
    case "success":
      return { symbol: "●", label: "성공", className: "text-accent" };
    case "partial":
      return { symbol: "▲", label: "일부 성공", className: "text-fg-strong" };
    case "failed":
      return { symbol: "✕", label: "실패", className: "text-danger" };
  }
}

export function StatusBadge({ result }: { result: RunResult | null }) {
  const meta = resultMeta(result);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.className}`}
    >
      <span aria-hidden>{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}
