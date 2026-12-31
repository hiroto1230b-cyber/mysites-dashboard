"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createExpense } from "@/app/dashboard/actions";
import { todayInJapan } from "@/lib/expenses";
import type { Site } from "@/types/site";

interface ExpenseFormDialogProps {
  site: Pick<Site, "id" | "name">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExpenseFormDialog({ site, open, onOpenChange }: ExpenseFormDialogProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(() => todayInJapan());
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await createExpense(site.id, { date, amount: Number(amount), memo });
      if (result.error) {
        setError(result.error);
        return;
      }
      toast.success("支出を記録しました");
      // 続けて記録するとき、同じ内容を二重に登録しないよう空に戻す
      setAmount("");
      setMemo("");
      onOpenChange(false);
      router.refresh();
    } catch {
      setError("記録に失敗しました。通信状況を確認して、もう一度お試しください");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{site.name}の支出を記録</DialogTitle>
          <DialogDescription>
            広告費や素材の購入など、一度きりの支出を記録します。毎月かかる費用は「経営設定」の月額コストに入れてください。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="expenseDate">支払った日</Label>
            <Input id="expenseDate" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expenseAmount">金額(円)</Label>
            <Input
              id="expenseAmount"
              type="number"
              inputMode="numeric"
              min={1}
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expenseMemo">内容</Label>
            <Input
              id="expenseMemo"
              required
              maxLength={100}
              placeholder="例: Instagram広告"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "保存中..." : "記録する"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
