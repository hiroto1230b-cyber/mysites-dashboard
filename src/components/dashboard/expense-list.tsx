"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExpenseFormDialog } from "@/components/dashboard/expense-form-dialog";
import { deleteExpense } from "@/app/dashboard/actions";
import type { ExpenseRow, Site } from "@/types/site";

const yen = (n: number) => `¥${new Intl.NumberFormat("ja-JP").format(n)}`;
const formatDate = (date: string) => date.split("-").map(Number).join("/");

interface ExpenseListProps {
  site: Pick<Site, "id" | "name">;
  /** null = 読み込めなかった(0件と区別する) */
  expenses: ExpenseRow[] | null;
}

export function ExpenseList({ site, expenses }: ExpenseListProps) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(expense: ExpenseRow) {
    if (!confirm(`${formatDate(expense.date)}「${expense.memo}」${yen(expense.amount)} を削除しますか?`)) return;
    setDeletingId(expense.id);
    try {
      const result = await deleteExpense(expense.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("支出を削除しました");
      router.refresh();
    } catch {
      toast.error("削除に失敗しました");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base font-semibold">単発の支出</CardTitle>
        <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="size-4" />
          支出を記録
        </Button>
        <ExpenseFormDialog site={site} open={formOpen} onOpenChange={setFormOpen} />
      </CardHeader>
      <CardContent>
        {expenses === null ? (
          <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">
            支出を読み込めませんでした。損益に単発の支出が含まれていない可能性があります。
          </p>
        ) : expenses.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">まだ支出の記録がありません。</p>
        ) : (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto">
            {expenses.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-1 text-sm">
                <span className="shrink-0 text-muted-foreground tabular-nums">{formatDate(e.date)}</span>
                <span className="min-w-0 flex-1 break-words text-foreground">{e.memo}</span>
                <span className="shrink-0 font-medium text-foreground tabular-nums">{yen(e.amount)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${formatDate(e.date)}「${e.memo}」を削除`}
                  disabled={deletingId === e.id}
                  onClick={() => handleDelete(e)}
                >
                  <Trash2 className="size-4 text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
