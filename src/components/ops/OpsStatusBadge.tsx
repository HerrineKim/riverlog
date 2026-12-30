import type { RunResult, SourceId } from "@/lib/ops/contract";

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
    case null:
      return {
        symbol: "?",
        label: "알 수 없음",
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
