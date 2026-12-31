"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface SiteFormInput {
  name: string;
  url: string;
  custom_api_url: string;
  api_secret_key: string;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証が必要です");
  return { supabase, user };
}

export async function createSite(input: SiteFormInput) {
  const { supabase, user } = await requireUser();

  const { error } = await supabase.from("sites").insert({
    user_id: user.id,
    name: input.name,
    url: input.url,
    custom_api_url: input.custom_api_url,
    api_secret_key: input.api_secret_key,
  });

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export async function updateSite(siteId: string, input: SiteFormInput) {
  const { supabase } = await requireUser();

  const { error } = await supabase
    .from("sites")
    .update({
      name: input.name,
      url: input.url,
      custom_api_url: input.custom_api_url,
      api_secret_key: input.api_secret_key,
    })
    .eq("id", siteId);

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export async function deleteSite(siteId: string) {
  const { supabase } = await requireUser();

  const { error } = await supabase.from("sites").delete().eq("id", siteId);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export async function setSiteActive(siteId: string, active: boolean) {
  const { supabase } = await requireUser();

  const { error } = await supabase
    .from("sites")
    .update({ status: active ? "active" : "inactive" })
    .eq("id", siteId);

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export interface SiteSettingsInput {
  pillar: "1" | "2" | "3" | null;
  monthly_cost: number | null;
  cost_start_date: string | null;
  unit_price: number | null;
  target_pv: number | null;
  target_revenue: number | null;
  target_paid_subscribers: number | null;
}

export async function updateSiteSettings(siteId: string, input: SiteSettingsInput) {
  const { supabase } = await requireUser();

  const { error } = await supabase.from("sites").update(input).eq("id", siteId);

  if (error) {
    // 経営設定の列を追加するSQLが未実行だと、ここで「列が無い」エラーになる
    if (error.message.includes("column")) {
      throw new Error("経営設定の列がまだありません。supabase/ の add_site_settings.sql と add_cost_start_date.sql を実行してください");
    }
    throw new Error(error.message);
  }
  revalidatePath("/dashboard", "layout");
}

export async function upsertMonthlyRevenue(siteId: string, yearMonth: string, revenue: number) {
  const { supabase, user } = await requireUser();

  const { error: historyError } = await supabase
    .from("revenue_history")
    .upsert(
      { site_id: siteId, user_id: user.id, year_month: yearMonth, revenue },
      { onConflict: "site_id,year_month" }
    );

  if (historyError) throw new Error(historyError.message);

  const currentMonth = new Date().toISOString().slice(0, 7);
  if (yearMonth.startsWith(currentMonth)) {
    const { error: siteError } = await supabase
      .from("sites")
      .update({ revenue })
      .eq("id", siteId);
    if (siteError) throw new Error(siteError.message);
  }

  revalidatePath("/dashboard");
}

export interface ExpenseInput {
  date: string;
  amount: number;
  memo: string;
}

// 本番では throw したメッセージが画面に届かないため、理由は戻り値で返す
export async function createExpense(siteId: string, input: ExpenseInput): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();

  const memo = input.memo.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { error: "支払った日を入力してください" };
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return { error: "金額は1円以上の整数で入力してください" };
  if (memo.length === 0 || memo.length > 100) return { error: "内容は1〜100文字で入力してください" };

  const { error } = await supabase
    .from("expenses")
    .insert({ site_id: siteId, user_id: user.id, date: input.date, amount: input.amount, memo });

  if (error) {
    console.error("createExpense", error);
    return { error: "支出を記録できませんでした" };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function deleteExpense(expenseId: string): Promise<{ error?: string }> {
  const { supabase } = await requireUser();

  const { error } = await supabase.from("expenses").delete().eq("id", expenseId);
  if (error) {
    console.error("deleteExpense", error);
    return { error: "支出を削除できませんでした" };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
