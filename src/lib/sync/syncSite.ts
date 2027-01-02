import type { SupabaseClient } from "@supabase/supabase-js";
import type { Site, TrafficSource } from "@/types/site";

interface SiteStatsResponse {
  site?: string;
  pv?: number;
  pv_today?: number;
  pv_total?: number;
  pv_total_window_days?: number | null;
  revenue?: number;
  unique_visitors_30d?: number | null;
  paid_subscribers?: number | null;
  trialing?: number | null;
  mrr?: number | null;
  new_signups_7d?: number | null;
  sources?: TrafficSource[] | null;
  updated_at?: string;
}

// サイトが任意で返す事業指標。API のキー名 → sites テーブルの列名。
const OPTIONAL_METRICS = {
  unique_visitors_30d: "unique_visitors",
  paid_subscribers: "paid_subscribers",
  trialing: "trialing",
  mrr: "mrr",
  new_signups_7d: "new_signups_7d",
  pv_total_window_days: "pv_total_window_days",
} as const;

/**
 * レスポンスに含まれていたキーだけを列に反映する。
 * キー自体が無い = そのサイトは報告していないので、既存の値に触らない。
 * null が来た = 計測に失敗したので、古い値を残さず null にする。
 */
function pickOptionalMetrics(data: SiteStatsResponse) {
  const update: Record<string, number | null> = {};
  for (const [apiKey, column] of Object.entries(OPTIONAL_METRICS)) {
    if (!(apiKey in data)) continue;
    const value = data[apiKey as keyof typeof OPTIONAL_METRICS];
    update[column] = typeof value === "number" ? value : null;
  }
  return update;
}

const FETCH_TIMEOUT_MS = 10_000;

export interface SyncResult {
  siteId: string;
  ok: boolean;
  error?: string;
}

function currentMonthStart() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function todayDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export async function syncSite(
  supabase: SupabaseClient,
  site: Pick<Site, "id" | "user_id" | "custom_api_url" | "api_secret_key">
): Promise<SyncResult> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const res = await fetch(site.custom_api_url, {
      headers: { Authorization: `Bearer ${site.api_secret_key}` },
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    if (!res.ok) {
      throw new Error(`APIが ${res.status} を返しました`);
    }

    const data: SiteStatsResponse = await res.json();

    if (typeof data.pv !== "number") {
      throw new Error("レスポンスにpvが含まれていません");
    }

    const hasRevenue = typeof data.revenue === "number";

    const { error } = await supabase
      .from("sites")
      .update({
        pv: data.pv,
        pv_today: data.pv_today ?? 0,
        pv_total: data.pv_total ?? 0,
        ...(hasRevenue ? { revenue: data.revenue } : {}),
        ...pickOptionalMetrics(data),
        // sourcesは配列なのでpickOptionalMetrics(数値専用)の対象外。同様に「キーがあれば反映」する。
        ...("sources" in data ? { traffic_sources: data.sources ?? null } : {}),
        status: "active",
        last_synced_at: new Date().toISOString(),
        last_sync_error: null,
      })
      .eq("id", site.id);

    if (error) throw new Error(error.message);

    const monthStart = currentMonthStart();

    // 週次表示のため、本日分のpv_todayを日付ごとに蓄積する。
    // 1日に複数回同期しても同じ日付の行は上書きされる(その日最後の値になる)。
    await supabase.from("pv_daily").upsert(
      { site_id: site.id, user_id: site.user_id, date: todayDate(), pv_today: data.pv_today ?? 0 },
      { onConflict: "site_id,date" }
    );

    // 月次は、その月の1日からの日次PVの合計を入れる(直近30日のPVを入れると、月初に前月分が混ざる)。
    // 合計を読めなかったときは書かない: 誤った値で上書きするより、前回の値を残す
    const { data: monthRows } = await supabase
      .from("pv_daily")
      .select("pv_today")
      .eq("site_id", site.id)
      .gte("date", monthStart)
      .lte("date", todayDate());
    if (monthRows && monthRows.length > 0) {
      const monthPv = monthRows.reduce((sum, r) => sum + Number(r.pv_today), 0);
      await supabase.from("pv_history").upsert(
        { site_id: site.id, user_id: site.user_id, year_month: monthStart, pv: monthPv },
        { onConflict: "site_id,year_month" }
      );
    }

    // MRR・有料会員などの推移を見るため、本日分の事業指標を記録する。
    // 報告していない指標は null(0 と区別する)。結果は見ない: 記録の失敗で同期全体を失敗扱いにしない
    const metricOrNull = (v: unknown) => (typeof v === "number" ? v : null);
    await supabase.from("metrics_daily").upsert(
      {
        site_id: site.id,
        user_id: site.user_id,
        date: todayDate(),
        pv: data.pv,
        unique_visitors: metricOrNull(data.unique_visitors_30d),
        paid_subscribers: metricOrNull(data.paid_subscribers),
        trialing: metricOrNull(data.trialing),
        mrr: metricOrNull(data.mrr),
        revenue: hasRevenue ? data.revenue : null,
      },
      { onConflict: "site_id,date" }
    );

    // APIがrevenueを返すサイト(Stripe等の自動取得)のみ、revenue_historyも自動更新する。
    // 手動記録のサイトはここで上書きしない。
    if (hasRevenue) {
      await supabase.from("revenue_history").upsert(
        { site_id: site.id, user_id: site.user_id, year_month: monthStart, revenue: data.revenue },
        { onConflict: "site_id,year_month" }
      );
    }

    return { siteId: site.id, ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラーが発生しました";

    await supabase
      .from("sites")
      .update({
        status: "error",
        last_synced_at: new Date().toISOString(),
        last_sync_error: message,
      })
      .eq("id", site.id);

    return { siteId: site.id, ok: false, error: message };
  }
}
