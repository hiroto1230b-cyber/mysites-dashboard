"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  Cell,
  ComposedChart,
  Line,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MONTHLY_TOTAL_SINCE } from "@/lib/pv";
import type { PvHistoryRow, RevenueHistoryRow, Site } from "@/types/site";

interface MonthlyTrendChartProps {
  sites: Site[];
  revenueHistory: RevenueHistoryRow[];
  pvHistory: PvHistoryRow[];
  /** 指定すると、このサイトに固定してサイト選択セレクタを表示しない(サイト詳細ページ用) */
  fixedSiteId?: string;
}

const ALL_SITES = "__all__";

function formatMonthLabel(yearMonth: string) {
  const d = new Date(yearMonth);
  return `${d.getFullYear()}/${d.getMonth() + 1}`;
}

export function MonthlyTrendChart({ sites, revenueHistory, pvHistory, fixedSiteId }: MonthlyTrendChartProps) {
  const [selectedState, setSelected] = useState<string>(ALL_SITES);
  const selected = fixedSiteId ?? selectedState;

  const chartData = useMemo(() => {
    const pvByMonth = new Map<string, Map<string, number>>();
    const revenueByMonth = new Map<string, Map<string, number>>();

    for (const row of pvHistory) {
      const monthKey = row.year_month.slice(0, 7);
      if (!pvByMonth.has(monthKey)) pvByMonth.set(monthKey, new Map());
      pvByMonth.get(monthKey)!.set(row.site_id, row.pv);
    }
    for (const row of revenueHistory) {
      const monthKey = row.year_month.slice(0, 7);
      if (!revenueByMonth.has(monthKey)) revenueByMonth.set(monthKey, new Map());
      revenueByMonth.get(monthKey)!.set(row.site_id, row.revenue);
    }

    const months = Array.from(new Set([...pvByMonth.keys(), ...revenueByMonth.keys()])).sort();

    return months.map((month) => {
      const pvBySite = pvByMonth.get(month) ?? new Map();
      const revenueBySite = revenueByMonth.get(month) ?? new Map();

      const pv =
        selected === ALL_SITES
          ? Array.from(pvBySite.values()).reduce((sum, v) => sum + v, 0)
          : pvBySite.get(selected) ?? 0;
      // 記録が無い月は null にして線を途切れさせる(本当に0円だった月と区別するため)
      const revenue =
        selected !== ALL_SITES
          ? revenueBySite.get(selected) ?? null
          : revenueBySite.size === 0
            ? null
            : Array.from(revenueBySite.values()).reduce((sum, v) => sum + v, 0);

      return { month: formatMonthLabel(month), pv, revenue, isRolling: month < MONTHLY_TOTAL_SINCE };
    });
  }, [pvHistory, revenueHistory, selected]);

  const hasRolling = chartData.some((d) => d.isRolling);

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base font-semibold">月次PV・収益推移</CardTitle>
        {!fixedSiteId && (
          <Select value={selected} onValueChange={(value) => setSelected(value ?? ALL_SITES)}>
            <SelectTrigger className="w-40" size="sm" aria-label="表示するサイト">
              <SelectValue>
                {selected === ALL_SITES ? "全サイト合算" : sites.find((s) => s.id === selected)?.name ?? "全サイト合算"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SITES}>全サイト合算</SelectItem>
              {sites.map((site) => (
                <SelectItem key={site.id} value={site.id}>
                  {site.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            まだ月次データがありません。「同期」と「収益を記録」を行うと今月分から記録されます。
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={chartData} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: "#8e8e93" }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
              />
              <YAxis
                yAxisId="pv"
                tick={{ fontSize: 12, fill: "#8e8e93" }}
                axisLine={false}
                tickLine={false}
                width={50}
                label={{ value: "PV", angle: -90, position: "insideLeft", fontSize: 11, fill: "#8e8e93" }}
              />
              <YAxis
                yAxisId="revenue"
                orientation="right"
                tick={{ fontSize: 12, fill: "#8e8e93" }}
                axisLine={false}
                tickLine={false}
                width={70}
                tickFormatter={(value) => `¥${new Intl.NumberFormat("ja-JP", { notation: "compact" }).format(value)}`}
                label={{ value: "収益", angle: 90, position: "insideRight", fontSize: 11, fill: "#8e8e93" }}
              />
              <Tooltip
                formatter={(value, name, item) =>
                  name === "revenue"
                    ? [`¥${new Intl.NumberFormat("ja-JP").format(Number(value))}`, "収益"]
                    : [new Intl.NumberFormat("ja-JP").format(Number(value)), item.payload.isRolling ? "PV(直近30日)" : "PV(月の合計)"]
                }
                contentStyle={{ borderRadius: 12, borderColor: "var(--border)", backgroundColor: "var(--popover)", color: "var(--popover-foreground)", fontSize: 12 }}
              />
              <Legend
                formatter={(value) => (value === "revenue" ? "収益" : "PV")}
                wrapperStyle={{ fontSize: 12 }}
              />
              <Bar yAxisId="pv" dataKey="pv" fill="#34c759" radius={[6, 6, 0, 0]} barSize={28}>
                {chartData.map((d) => (
                  <Cell key={d.month} fillOpacity={d.isRolling ? 0.45 : 1} />
                ))}
                <LabelList
                  dataKey="pv"
                  position="top"
                  formatter={(value) => new Intl.NumberFormat("ja-JP").format(Number(value ?? 0))}
                  // 収益の線と重なっても読めるよう、文字の周りを背景色で縁取る
                  style={{ fontSize: 11, fill: "var(--foreground)", stroke: "var(--card)", strokeWidth: 4, paintOrder: "stroke" }}
                />
              </Bar>
              <Line
                yAxisId="revenue"
                type="monotone"
                dataKey="revenue"
                stroke="#ff9500"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
        {hasRolling && (
          <p className="mt-2 text-xs text-muted-foreground">
            濃い棒はその月の合計(今月は最後の同期まで)。薄い棒は2026年12月以前で、当時の直近30日の合計です。
          </p>
        )}
      </CardContent>
    </Card>
  );
}
