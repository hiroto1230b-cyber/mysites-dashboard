-- expenses: サイトごとの単発の支出(広告費・素材の購入など)。手動記録。
-- 毎月かかる固定費は sites.monthly_cost に入れる。二重に数えないよう、こちらには入れない。
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null, -- 支払った日(日本時間)
  amount numeric not null check (amount > 0), -- 円
  memo text not null check (char_length(memo) between 1 and 100), -- 何に使ったか
  created_at timestamptz not null default now()
);

create index expenses_site_id_date_idx on public.expenses (site_id, date);

alter table public.expenses enable row level security;

create policy "select own expenses" on public.expenses
  for select using (auth.uid() = user_id);
-- 他人のサイトに紐づく行を作れないよう、サイトの持ち主であることも確かめる
create policy "insert own expenses" on public.expenses
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.sites s where s.id = site_id and s.user_id = auth.uid())
  );
create policy "delete own expenses" on public.expenses
  for delete using (auth.uid() = user_id);
