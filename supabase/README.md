# Supabase security

The app talks to Supabase straight from the browser using the **anon key**. That key is public by design: it's in the shipped JavaScript, and it was committed to this public repo's history in October 2026. What keeps the data private is **Row Level Security (RLS)** plus **sign-ups being disabled**.

## Checklist

1. **Make a backup.** Dashboard → Database → Backups.
2. **Rotate the leaked key.** Dashboard → Project Settings → API Keys → **New publishable key**. Put the new `sb_publishable_…` key in `VITE_SUPABASE_ANON_KEY` in your local `.env` and in your hosting provider's environment variables, then redeploy. Once the app works with the new key, delete the old publishable key, and disable the legacy API keys if they're still active. Never put an `sb_secret_…` key in the app.
3. **Turn off sign-ups.** Dashboard → Authentication → Sign In / Providers → turn off *Allow new users to sign up*. Without this, anyone could create an account and call the sale and payment functions.
4. **Audit.** Run [`security-audit.sql`](security-audit.sql) in the SQL Editor. It's read-only. Save the results.
5. **Harden.** Run [`migrations/20261130000000_security_hardening.sql`](migrations/20261130000000_security_hardening.sql). It runs as one transaction and is safe to re-run. It:
   - creates a private staff allowlist containing the two shop accounts, and stops if neither account is found
   - turns RLS on for every table and limits access to staff only
   - makes views such as `customers_view` follow RLS
   - removes all access for logged-out visitors (`anon`)
   - pins `search_path` on `SECURITY DEFINER` functions
6. **Verify.** Re-run the audit; queries 1–5 should return no rows. Then, from the project root:

   ```powershell
   npm run check:security
   ```

   This uses only the anon key from `.env`, the same access any visitor has, and fails if any table can be read without logging in.
7. **Smoke-test the app.** Log in as each account, make a cash sale and a credit sale, and record a payment.

## Recommended next step

Add a staff check at the top of each `SECURITY DEFINER` function (`create_sale`, `record_payment`, `add_credit_purchase`):

```sql
if not private.is_staff() then
  raise exception 'not allowed';
end if;
```
