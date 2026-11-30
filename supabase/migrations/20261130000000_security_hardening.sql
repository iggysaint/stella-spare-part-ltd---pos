-- =====================================================================
-- Stella POS — security hardening
--
-- Goal: only the two shop accounts (signed in) can touch any data.
-- Logged-out visitors holding the public anon key get nothing.
--
-- Safe to re-run. Runs in one transaction: if any statement fails,
-- nothing is changed. Take a backup first (Dashboard → Database → Backups).
-- Run security-audit.sql before and after to compare.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. Staff allowlist, kept in a schema the API does not expose.
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists private.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  label   text not null
);
revoke all on private.staff from public, anon, authenticated;
-- No policies on purpose: only private.is_staff() (runs as the owner) reads it.
alter table private.staff enable row level security;

-- Register the two shop accounts by email (they must already exist in Auth).
insert into private.staff (user_id, label)
select id, 'Mama Stella' from auth.users where email = 'stellagyanfi2@gmail.com'
on conflict (user_id) do nothing;
insert into private.staff (user_id, label)
select id, 'Administrator' from auth.users where email = 'mr.ignatiusarthur@gmail.com'
on conflict (user_id) do nothing;

do $$
begin
  if (select count(*) from private.staff) = 0 then
    raise exception 'No staff accounts found in auth.users — aborting so you are not locked out.';
  end if;
end $$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.staff where user_id = (select auth.uid()));
$$;
revoke all on function private.is_staff() from public, anon;
grant execute on function private.is_staff() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Every public table: RLS on, staff-only access.
--    The RESTRICTIVE policy is ANDed with the existing policies, so the
--    existing `using (true)` policies now only let staff in.
--    Existing policies are kept as they are: they deliberately allow no
--    DELETE on sales / sale_items / credit_transactions and no UPDATE on
--    sales, which keeps the sales record tamper-resistant.
--    A table with no policies at all gets a staff-only full-access policy.
-- ---------------------------------------------------------------------
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    execute format('alter table public.%I enable row level security', t.relname);

    execute format('drop policy if exists staff_only on public.%I', t.relname);
    execute format(
      'create policy staff_only on public.%I as restrictive for all to public
         using ((select private.is_staff())) with check ((select private.is_staff()))',
      t.relname);

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t.relname
        and policyname not in ('staff_only', 'staff_full_access')
    ) then
      execute format('drop policy if exists staff_full_access on public.%I', t.relname);
      execute format(
        'create policy staff_full_access on public.%I as permissive for all to authenticated
           using ((select private.is_staff())) with check ((select private.is_staff()))',
        t.relname);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 3. Views run with the caller's permissions, so RLS applies through them
--    (customers_view, credit_transactions_view, …). Needs Postgres 15+.
-- ---------------------------------------------------------------------
do $$
declare v record;
begin
  for v in
    select c.relname from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
  loop
    execute format('alter view public.%I set (security_invoker = true)', v.relname);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. Logged-out visitors: no table, sequence or function access at all.
-- ---------------------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant  execute on all functions in schema public to authenticated;

alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------
-- 5. SECURITY DEFINER functions (create_sale, record_payment, …):
--    pin search_path so a caller cannot shadow tables/functions.
--    These run as their owner and skip RLS, so they rely on step 4
--    (no anon access) plus sign-ups being DISABLED in Auth settings.
--    Stronger: add `if not private.is_staff() then raise exception
--    'not allowed'; end if;` at the top of each function body.
-- ---------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.prokind = 'f'
      and not coalesce(array_to_string(p.proconfig, ',') like '%search_path%', false)
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
  end loop;
end $$;

commit;

-- After running: re-run security-audit.sql. Queries 1–5 should return no rows,
-- then run `npm run check:security` to confirm from the outside.
