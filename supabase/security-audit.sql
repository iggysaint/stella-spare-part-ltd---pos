-- =====================================================================
-- Stella POS — read-only security audit
-- Run in Supabase Dashboard → SQL Editor. Changes nothing.
-- Returns ONE table: every row is something to look at.
-- An empty result means nothing was found.
-- =====================================================================

-- 1. Tables without Row Level Security: anyone with the public key can read/write them.
select '1 table without RLS' as issue, c.relname::text as object, null::text as detail
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity

union all
-- 2. Policies that apply to logged-out users, or that allow everything with `true`.
select '2 loose policy', tablename || '.' || policyname,
       format('cmd=%s roles=%s using=%s check=%s', cmd, roles, qual, with_check)
from pg_policies
where schemaname = 'public'
  and (roles && array['anon', 'public']::name[] or qual = 'true' or with_check = 'true')

union all
-- 3. Views that ignore RLS (they run as their owner, not the caller).
select '3 view bypasses RLS', c.relname::text, null
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'v'
  and not coalesce(c.reloptions::text[] @> array['security_invoker=true'], false)

union all
-- 4. Functions logged-out users can call, or SECURITY DEFINER functions without a fixed search_path.
select '4 function', p.oid::regprocedure::text,
       format('security_definer=%s anon_can_execute=%s settings=%s',
              p.prosecdef, has_function_privilege('anon', p.oid, 'execute'), p.proconfig)
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (has_function_privilege('anon', p.oid, 'execute')
       or (p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path%', false)))

union all
-- 5. Table privileges still granted to logged-out users.
select '5 anon table grant', table_name::text, string_agg(privilege_type, ', ')
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon'
group by table_name

union all
-- 6. Every policy that exists, for reference.
select '6 policy (info)', tablename || '.' || policyname,
       format('%s cmd=%s roles=%s using=%s check=%s', permissive, cmd, roles, qual, with_check)
from pg_policies
where schemaname = 'public'

order by 1, 2;
