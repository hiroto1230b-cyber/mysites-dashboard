import { cn } from "@/lib/utils";

/** 目標の達成度。一覧と詳細で色の意味を揃えるため、色はここだけで決める(達成=緑、途中=青) */
export function ProgressBar({ ratio, className }: { ratio: number; className?: string }) {
  const pct = Math.min(Math.max(ratio, 0), 1) * 100;
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className={`h-full rounded-full ${ratio >= 1 ? "bg-green-500" : "bg-primary"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
