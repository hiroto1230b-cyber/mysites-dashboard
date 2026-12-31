import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { syncSite } from "@/lib/sync/syncSite";

// 実行は UTC 23時台(日本時間 朝8時台)。各サイトの pv_today は UTC 0時(日本時間9時)に0へ戻るため、
// 戻る直前に取らないと1日分のPVが記録されない。Hobbyプランは最大1時間遅れるので23:00に設定している。
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();

  const { data: sites, error } = await supabase
    .from("sites")
    .select("id, user_id, custom_api_url, api_secret_key")
    // error も含める(一時的な失敗から翌日の実行で自動復旧させるため)。停止中だけ除く
    .in("status", ["active", "error"]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!sites || sites.length === 0) {
    return NextResponse.json({ results: [] });
  }

  const results = await Promise.allSettled(sites.map((site) => syncSite(supabase, site)));

  const settled = results.map((r, i) =>
    r.status === "fulfilled" ? r.value : { siteId: sites[i].id, ok: false, error: "同期に失敗しました" }
  );

  return NextResponse.json({ results: settled });
}
