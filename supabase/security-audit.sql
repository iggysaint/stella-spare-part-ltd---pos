-- =====================================================================
-- Stella POS — read-only security audit
-- Run in Supabase Dashboard → SQL Editor. Changes nothing.
-- Each query returns rows that need attention; an empty result is good.
-- =====================================================================

-- 1. Tables in the public schema WITHOUT Row Level Security.
--    Anyone holding the anon key can read/write these freely.
select c.relname as table_without_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- 2. Policies that apply to logged-out users (anon / public role)
--    or that allow everything with `true`.
select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and (roles && array['anon', 'public']::name[] or qual = 'true' or with_check = 'true');

-- 3. Views that bypass RLS (run as their owner instead of the caller).
--    e.g. customers_view, credit_transactions_view.
select c.relname as view_bypassing_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'v'
  and not coalesce(c.reloptions::text[] @> array['security_invoker=true'], false);

-- 4. Functions logged-out users can call, plus SECURITY DEFINER functions
--    with no fixed search_path (a known privilege-escalation pattern).
select p.oid::regprocedure as function,
       p.prosecdef as security_definer,
       p.proconfig as settings,
       has_function_privilege('anon', p.oid, 'execute') as anon_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (has_function_privilege('anon', p.oid, 'execute')
       or (p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path%', false)));

-- 5. Table privileges still granted to anon.
select table_name, string_agg(privilege_type, ', ') as anon_privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon'
group by table_name;

-- 6. Every login account. Only the two shop accounts should be listed.
select id, email, created_at, last_sign_in_at from auth.users order by created_at;
