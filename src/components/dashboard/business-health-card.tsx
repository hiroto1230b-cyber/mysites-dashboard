import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/dashboard/progress-bar";
import { goalProgress, profitSummary, type CumulativeProfit } from "@/lib/business";
import type { Site } from "@/types/site";

const yen = (n: number) => `¥${new Intl.NumberFormat("ja-JP").format(n)}`;

export function BusinessHealthCard({
  site,
  oneOff = 0,
  cumulative,
}: {
  site: Site;
  oneOff?: number;
  cumulative: CumulativeProfit | null;
}) {
  const profit = profitSummary(site, oneOff);
  const goals = goalProgress(site);

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-semibold">損益と目標</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <section className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">今月の損益</p>
          {profit === null ? (
            <p className="text-sm text-muted-foreground">
              月額コストが未設定です。メニューの「経営設定」から入力すると、損益と黒字化までの距離が出ます。
              {oneOff > 0 && <span className="mt-1 block text-foreground">今月の単発支出: {yen(oneOff)}</span>}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span
                  className={`text-2xl font-semibold tracking-tight ${
                    profit.profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {profit.profit >= 0 ? "+" : "−"}
                  {yen(Math.abs(profit.profit))}
                </span>
                <span className="text-xs text-muted-foreground">
                  {profit.revenueLabel} {yen(profit.revenue)} − コスト {yen(profit.cost)}
                  {profit.oneOff > 0 && ` − 単発支出 ${yen(profit.oneOff)}`}
                </span>
              </div>
              {profit.shortfall === 0 ? (
                <p className="text-sm text-green-700 dark:text-green-400">{profit.oneOff > 0 ? "毎月の収支は黒字です(単発支出を除く)。" : "黒字です。"}</p>
              ) : profit.contractsNeeded !== null ? (
                <p className="text-sm text-foreground">
                  {profit.oneOff > 0 ? "毎月の黒字まで" : "黒字まで"} <span className="font-semibold">あと{profit.contractsNeeded}契約</span>
                  <span className="text-muted-foreground">(不足 {yen(profit.shortfall)})</span>
                </p>
              ) : (
                <p className="text-sm text-foreground">
                  {profit.oneOff > 0 ? "毎月の黒字まで" : "黒字まで"} <span className="font-semibold">あと{yen(profit.shortfall)}</span>
                  <span className="text-muted-foreground">(月額単価を設定すると契約数で出ます)</span>
                </p>
              )}
            </>
          )}
        </section>

        <section className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">累計の損益</p>
          {cumulative ? (
            <>
              <p
                className={`text-2xl font-semibold tracking-tight ${
                  cumulative.profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                }`}
              >
                {cumulative.profit >= 0 ? "+" : "−"}
                {yen(Math.abs(cumulative.profit))}
              </p>
              <p className="text-xs text-muted-foreground">
                収益の記録 {yen(cumulative.revenue)} − コスト {yen(cumulative.cost)}({cumulative.payments}回分)
                {cumulative.oneOff > 0 && ` − 単発支出 ${yen(cumulative.oneOff)}`}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {profit !== null && site.cost_start_date
                ? "記録を読み込めなかったため、計算できませんでした。"
                : "「経営設定」で月額コストと開始日を入れると出ます。"}
            </p>
          )}
        </section>

        <section className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">月の目標</p>
          {goals.length === 0 ? (
            <p className="text-sm text-muted-foreground">目標が未設定です。「経営設定」から入力できます。</p>
          ) : (
            goals.map((goal) => (
              <div key={goal.label} className="space-y-1">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-muted-foreground">{goal.label}</span>
                  <span className="text-foreground">
                    {goal.current === null ? (
                      <span className="text-muted-foreground">未計測</span>
                    ) : (
                      <>
                        <span className="font-semibold">{goal.format(goal.current)}</span>
                        <span className="text-muted-foreground"> / {goal.format(goal.target)}</span>
                        {goal.target > 0 && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {Math.round((goal.current / goal.target) * 100)}%
                          </span>
                        )}
                      </>
                    )}
                  </span>
                </div>
                {goal.current !== null && goal.target > 0 && <ProgressBar ratio={goal.current / goal.target} />}
              </div>
            ))
          )}
        </section>
      </CardContent>
    </Card>
  );
}
