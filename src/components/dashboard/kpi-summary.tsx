import { Card, CardContent } from "@/components/ui/card";

interface KpiSummaryProps {
  totalPv: number;
  totalPvToday: number;
  totalRevenue: number;
  /** 月額コストを設定したサイトだけの損益合計。1つも設定が無ければ null */
  totalProfit: number | null;
  costConfiguredCount: number;
  /** コストの開始日まで設定したサイトだけの、これまでの損益の合計。1つも無ければ null */
  totalCumulative: number | null;
  cumulativeCount: number;
  // 以下はサイト側が報告しているときだけ値が入る。どのサイトも報告していなければ null
  totalUniqueVisitors: number | null;
  totalPaidSubscribers: number | null;
  totalMrr: number | null;
  totalNewSignups7d: number | null;
}

function formatNumber(n: number) {
  return new Intl.NumberFormat("ja-JP").format(n);
}

interface KpiItem {
  label: string;
  value: string | null;
  note?: string;
  /** value が null のときの表示。計測できない値は「未計測」、手入力が無い値は「未設定」 */
  emptyLabel?: string;
  valueClassName?: string;
}

function KpiGrid({ items, className = "sm:grid-cols-4" }: { items: KpiItem[]; className?: string }) {
  return (
    <div className={`grid grid-cols-2 gap-4 ${className}`}>
      {items.map((item) => (
        <Card key={item.label} className="shadow-sm">
          <CardContent className="py-2">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            {item.value === null ? (
              <p className="mt-1 text-2xl font-semibold tracking-tight text-muted-foreground/60">
                {item.emptyLabel ?? "未計測"}
              </p>
            ) : (
              <p className={`mt-1 text-2xl font-semibold tracking-tight ${item.valueClassName ?? "text-foreground"}`}>
                {item.value}
              </p>
            )}
            {item.note && <p className="mt-0.5 text-[11px] text-muted-foreground">{item.note}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function KpiSummary(props: KpiSummaryProps) {
  const orNull = (n: number | null, format: (n: number) => string) => (n === null ? null : format(n));

  return (
    <div className="space-y-4">
      <KpiGrid
        className="sm:grid-cols-3 lg:grid-cols-5 max-sm:[&>*:last-child]:col-span-2"
        items={[
          { label: "総PV(30日)", value: formatNumber(props.totalPv) },
          { label: "本日のPV", value: formatNumber(props.totalPvToday) },
          { label: "今月の収益合計", value: `¥${formatNumber(props.totalRevenue)}` },
          {
            label: "今月の損益",
            value: orNull(props.totalProfit, (n) => `${n >= 0 ? "+" : "−"}¥${formatNumber(Math.abs(n))}`),
            emptyLabel: "未設定",
            note:
              props.totalProfit === null
                ? "サイトの「経営設定」でコストを入れると出ます"
                : `コスト設定済み${props.costConfiguredCount}サイトの合計`,
            valueClassName:
              props.totalProfit === null ? undefined : props.totalProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400",
          },
          {
            label: "累計の損益",
            value: orNull(props.totalCumulative, (n) => `${n >= 0 ? "+" : "−"}¥${formatNumber(Math.abs(n))}`),
            emptyLabel: "未設定",
            note:
              props.totalCumulative === null
                ? "「経営設定」でコストと開始日を入れると出ます"
                : `開始日設定済み${props.cumulativeCount}サイトの合計`,
            valueClassName:
              props.totalCumulative === null
                ? undefined
                : props.totalCumulative >= 0
                  ? "text-green-600 dark:text-green-400"
                  : "text-red-600 dark:text-red-400",
          },
        ]}
      />
      <KpiGrid
        items={[
          {
            label: "ユニーク訪問者(30日)",
            value: orNull(props.totalUniqueVisitors, (n) => `${formatNumber(n)}人`),
            note: "計測しているサイトのみの合計",
          },
          {
            label: "有料会員数",
            value: orNull(props.totalPaidSubscribers, (n) => `${formatNumber(n)}人`),
          },
          {
            label: "MRR(月次経常収益)",
            value: orNull(props.totalMrr, (n) => `¥${formatNumber(n)}`),
          },
          {
            label: "新規登録(直近7日)",
            value: orNull(props.totalNewSignups7d, (n) => `${formatNumber(n)}人`),
          },
        ]}
      />
    </div>
  );
}
