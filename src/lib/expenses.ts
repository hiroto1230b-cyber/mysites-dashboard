import type { ExpenseRow } from "@/types/site";

/** 日本時間の今日(YYYY-MM-DD)。サーバーは UTC で動くため、月初の朝に前月扱いにならないよう明示する */
export function todayInJapan(now = new Date()): string {
  // sv-SE は YYYY-MM-DD 形式で返る
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);
}

/** 今月(日本時間)の単発支出の合計をサイトごとに出す */
export function oneOffThisMonthBySite(expenses: ExpenseRow[], now = new Date()): Record<string, number> {
  const month = todayInJapan(now).slice(0, 7);
  const totals: Record<string, number> = {};
  for (const e of expenses) {
    if (e.date.slice(0, 7) !== month) continue;
    totals[e.site_id] = (totals[e.site_id] ?? 0) + e.amount;
  }
  return totals;
}
