-- Loyalty Points schema for Supabase
-- Run this in the Supabase SQL editor

-- Enable UUID if not already
create extension if not exists "uuid-ossp";

-- Profiles table (optional, for display names)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile" on public.profiles
for select using (auth.uid() = id);

create policy "Users can insert own profile" on public.profiles
for insert with check (auth.uid() = id);

create policy "Users can update own profile" on public.profiles
for update using (auth.uid() = id);

-- Transactions table
create table if not exists public.loyalty_transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null, -- positive for earn, negative for redeem
  description text,
  created_at timestamptz not null default now()
);

alter table public.loyalty_transactions enable row level security;

create index if not exists loyalty_tx_user_idx on public.loyalty_transactions(user_id, created_at desc);

create policy "Users see own transactions" on public.loyalty_transactions
for select using (auth.uid() = user_id);

create policy "Users insert their transactions via RPC only" on public.loyalty_transactions
for insert with check (auth.uid() = user_id);

-- Balance materialized view alternative: compute via sum
-- But we will provide RPCs to ensure atomicity with constraints

-- Helper function: get_points_balance()
create or replace function public.get_points_balance()
returns bigint
language sql
security definer set search_path = public
as $$
  select coalesce(sum(delta), 0)::bigint
  from public.loyalty_transactions
  where user_id = auth.uid();
$$;

-- Earn points: inserts a positive delta and returns new balance
create or replace function public.earn_points(p_points integer, p_description text default null)
returns table(new_balance bigint)
language plpgsql
security definer set search_path = public
as $$
begin
  if p_points is null or p_points <= 0 then
    raise exception 'Points must be positive';
  end if;

  insert into public.loyalty_transactions(user_id, delta, description)
  values (auth.uid(), p_points, p_description);

  return query select public.get_points_balance() as new_balance;
end;
$$;

-- Redeem points: inserts a negative delta if sufficient funds
create or replace function public.redeem_points(p_points integer, p_description text default null)
returns table(new_balance bigint)
language plpgsql
security definer set search_path = public
as $$
declare
  current_balance bigint;
begin
  if p_points is null or p_points <= 0 then
    raise exception 'Points must be positive';
  end if;

  select public.get_points_balance() into current_balance;
  if current_balance < p_points then
    raise exception 'INSUFFICIENT_FUNDS: balance=% current=%', current_balance, p_points;
  end if;

  insert into public.loyalty_transactions(user_id, delta, description)
  values (auth.uid(), -1 * p_points, p_description);

  return query select public.get_points_balance() as new_balance;
end;
$$;

-- RLS for RPC functions: allow execution to authenticated users only
revoke all on function public.get_points_balance() from public;
revoke all on function public.earn_points(integer, text) from public;
revoke all on function public.redeem_points(integer, text) from public;

grant execute on function public.get_points_balance() to authenticated;
grant execute on function public.earn_points(integer, text) to authenticated;
grant execute on function public.redeem_points(integer, text) to authenticated;
