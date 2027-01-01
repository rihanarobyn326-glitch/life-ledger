-- LifeLedger: Unified Personal Finance & Daily Fitness Schema (PostgreSQL / Supabase)
-- Follows Supabase Postgres Best Practices:
--   - bigint generated always as identity primary keys
--   - exact numeric(12,2) for currency, timestamptz for timestamps, text + check constraints
--   - explicit indexes on all foreign keys and RLS predicates
--   - RLS enabled on every public table with (select auth.uid()) = user_id

-- ============================================================================
-- 1. Accounts (信用卡 / 第三方支付 / 储蓄卡 + 分期字段)
-- ============================================================================
create table if not exists public.accounts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  account_key text not null,
  name text not null,
  account_group text not null check (account_group in ('credit', 'wallet', 'debit')),
  institution text not null,
  brand_color text not null default '#007aff',
  balance numeric(12, 2) not null default 0.00,
  credit_limit numeric(12, 2) check (credit_limit is null or credit_limit >= 0),
  statement_day smallint check (statement_day is null or (statement_day between 1 and 31)),
  due_day smallint check (due_day is null or (due_day between 1 and 31)),
  installment_count smallint not null default 0 check (installment_count >= 0),
  installment_remaining numeric(12, 2) not null default 0.00 check (installment_remaining >= 0),
  installment_periods_left smallint check (installment_periods_left is null or installment_periods_left >= 0),
  installment_monthly numeric(12, 2) not null default 0.00 check (installment_monthly >= 0),
  note text not null default '',
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, account_key)
);

create index if not exists accounts_user_id_idx on public.accounts (user_id);

alter table public.accounts enable row level security;

create policy accounts_select_own on public.accounts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy accounts_insert_own on public.accounts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy accounts_update_own on public.accounts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy accounts_delete_own on public.accounts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 2. Transactions (支出 / 收入 / 信用卡还款)
-- ============================================================================
create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null,
  occurred_on date not null default current_date,
  tx_type text not null check (tx_type in ('expense', 'income', 'repayment', 'transfer')),
  account_key text not null,
  target_account_key text,
  category text not null,
  amount numeric(12, 2) not null check (amount > 0),
  fitness_linked boolean not null default false,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create index if not exists transactions_user_date_idx on public.transactions (user_id, occurred_on desc);
create index if not exists transactions_user_account_idx on public.transactions (user_id, account_key);

alter table public.transactions enable row level security;

create policy transactions_select_own on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy transactions_insert_own on public.transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy transactions_update_own on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy transactions_delete_own on public.transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. Workouts (每日训练主记录 + 动作组数明细 JSONB)
-- ============================================================================
create table if not exists public.workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null,
  workout_date date not null default current_date,
  workout_type text not null check (workout_type in ('力量训练', '有氧耐力', '核心拉伸', '综合体能')),
  title text not null,
  duration_min integer not null check (duration_min > 0),
  calories_burned integer not null default 0 check (calories_burned >= 0),
  sets_json jsonb not null default '[]'::jsonb,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create index if not exists workouts_user_date_idx on public.workouts (user_id, workout_date desc);

alter table public.workouts enable row level security;

create policy workouts_select_own on public.workouts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy workouts_insert_own on public.workouts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy workouts_update_own on public.workouts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy workouts_delete_own on public.workouts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. Daily Body & Nutrition Metrics (体重 / 体脂率 / 每日饮食宏量营养)
-- ============================================================================
create table if not exists public.daily_metrics (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  metric_date date not null default current_date,
  weight_kg numeric(5, 2) check (weight_kg is null or weight_kg > 0),
  body_fat_pct numeric(4, 1) check (body_fat_pct is null or (body_fat_pct > 0 and body_fat_pct < 70)),
  intake_kcal integer not null default 0 check (intake_kcal >= 0),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0),
  fat_g numeric(6, 1) not null default 0 check (fat_g >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, metric_date)
);

create index if not exists daily_metrics_user_date_idx on public.daily_metrics (user_id, metric_date desc);

alter table public.daily_metrics enable row level security;

create policy daily_metrics_select_own on public.daily_metrics
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy daily_metrics_insert_own on public.daily_metrics
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy daily_metrics_update_own on public.daily_metrics
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy daily_metrics_delete_own on public.daily_metrics
  for delete to authenticated
  using ((select auth.uid()) = user_id);
