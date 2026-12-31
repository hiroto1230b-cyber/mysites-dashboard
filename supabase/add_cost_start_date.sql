-- 月額コストの支払いが始まった日。累計の損益で、月額コストを何回払ったかを数えるために使う。
-- null = 未設定。推測では埋めず、画面にも「未設定」と出す。
alter table public.sites
  add column cost_start_date date;
