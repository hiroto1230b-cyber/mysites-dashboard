import { todayInJapan } from "@/lib/expenses";
import type { ExpenseRow, Pillar, RevenueHistoryRow, Site } from "@/types/site";

export const PILLAR_LABEL: Record<Pillar, string> = {
  "1": "柱① 本業",
  "2": "柱② 広告",
  "3": "柱③ サブスク",
};

export const PILLAR_ORDER: (Pillar | null)[] = ["1", "2", "3", null];

/** 列がまだ無い(マイグレーション前)と undefined になるため、数値以外はすべて未設定(null)扱いにする */
export function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * 損益の計算に使う「月の収益」。
 * サブスクのサイトは MRR(毎月入ってくる見込み)の方が実態に近いので優先する。
 * MRR を報告していないサイトは、今月記録された収益を使う。
 */
export function monthlyRevenueBasis(site: Site): { amount: number; label: string } {
  const mrr = num(site.mrr);
  if (mrr !== null) return { amount: mrr, label: "MRR" };
  return { amount: site.revenue, label: "今月の収益" };
}

export interface ProfitSummary {
  cost: number;
  /** 今月の単発支出の合計 */
  oneOff: number;
  revenue: number;
  revenueLabel: string;
  /** 今月の損益(単発支出も引いた額) */
  profit: number;
  /** 毎月の収支が黒字になるまでに足りない額。黒字なら 0。毎月は続かない単発支出は含めない */
  shortfall: number;
  /** 黒字までにあと何契約必要か。単価が未設定なら null */
  contractsNeeded: number | null;
}

/** 月額コストが未設定なら損益は出せないので null */
export function profitSummary(site: Site, oneOff = 0): ProfitSummary | null {
  const cost = num(site.monthly_cost);
  if (cost === null) return null;

  const { amount: revenue, label: revenueLabel } = monthlyRevenueBasis(site);
  const profit = revenue - cost - oneOff;
  const shortfall = Math.max(cost - revenue, 0);
  const unitPrice = num(site.unit_price);

  return {
    cost,
    oneOff,
    revenue,
    revenueLabel,
    profit,
    shortfall,
    contractsNeeded: unitPrice !== null && unitPrice > 0 ? Math.ceil(shortfall / unitPrice) : null,
  };
}

/**
 * 開始日から今日までに月額コストを何回払ったか。初回は開始日、以降は毎月同じ日。
 * 31日開始のように同じ日が無い月は、その月の末日に払ったとみなす。
 */
export function monthlyPaymentCount(startDate: string, today: string): number {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
  const months = (ty - sy) * 12 + (tm - sm);
  return Math.max(months + (td >= Math.min(sd, lastDay) ? 1 : 0), 0);
}

export interface CumulativeProfit {
  profit: number;
  /** 記録されている収益の合計 */
  revenue: number;
  /** 払った月額コストの合計(今の月額 × 回数) */
  cost: number;
  payments: number;
  oneOff: number;
}

/**
 * これまでの累計の損益。月額コストか開始日が未設定、または記録を読み込めなかったときは null。
 * 月額の変更履歴は持っていないので、今の月額が最初から続いているものとして計算する。
 */
export function cumulativeProfit(
  site: Site,
  revenueHistory: RevenueHistoryRow[] | null,
  expenses: ExpenseRow[] | null,
  today = todayInJapan()
): CumulativeProfit | null {
  const monthly = num(site.monthly_cost);
  if (monthly === null || !site.cost_start_date || !revenueHistory || !expenses) return null;

  const revenue = revenueHistory.filter((r) => r.site_id === site.id).reduce((sum, r) => sum + r.revenue, 0);
  const oneOff = expenses
    .filter((e) => e.site_id === site.id && e.date <= today)
    .reduce((sum, e) => sum + e.amount, 0);
  const payments = monthlyPaymentCount(site.cost_start_date, today);
  const cost = monthly * payments;

  return { profit: revenue - cost - oneOff, revenue, cost, payments, oneOff };
}

export interface GoalProgress {
  label: string;
  current: number | null;
  target: number;
  format: (n: number) => string;
}

const yen = (n: number) => `¥${new Intl.NumberFormat("ja-JP").format(n)}`;
const count = (unit: string) => (n: number) => `${new Intl.NumberFormat("ja-JP").format(n)}${unit}`;

/** 目標が設定されている項目だけを返す。今の値が計測できていない項目は current = null */
export function goalProgress(site: Site): GoalProgress[] {
  const goals: GoalProgress[] = [];

  const targetPv = num(site.target_pv);
  if (targetPv !== null) goals.push({ label: "PV(30日)", current: site.pv, target: targetPv, format: count("") });

  const targetRevenue = num(site.target_revenue);
  if (targetRevenue !== null) {
    goals.push({ label: "今月の収益", current: site.revenue, target: targetRevenue, format: yen });
  }

  const targetPaid = num(site.target_paid_subscribers);
  if (targetPaid !== null) {
    goals.push({ label: "有料会員", current: num(site.paid_subscribers), target: targetPaid, format: count("人") });
  }

  return goals;
}
