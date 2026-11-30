// Checks what a logged-out visitor can read using only the public anon key
// (exactly what anyone who opens the app or the GitHub history has).
// Read-only: it only runs SELECTs and never calls functions that change data.
//
// Usage: npm run check:security
import { createClient } from '@supabase/supabase-js';


const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in .env');
  process.exit(2);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const tables = [
  'products', 'customers', 'customers_view', 'sales', 'sale_items',
  'credit_transactions', 'credit_transactions_view', 'shop_settings', 'profiles',
];

let exposed = 0;
let unreachable = false;
for (const table of tables) {
  const { data, error, status } = await supabase.from(table).select('*').limit(1);
  if (status === 0 || status >= 500) {
    // Never got a real answer from the database — this proves nothing, so don't report it as safe.
    const reason = status === 0
      ? error?.details?.match(/Error: (.*)/)?.[1] ?? error?.message
      : `HTTP ${status}${String(error?.message).match(/<title>([^<]*)/)?.[1] ? ` (${String(error.message).match(/<title>([^<]*)/)[1]})` : ''}`;
    console.error(`  ERROR    could not get an answer from ${url}: ${reason}`);
    console.error('           Check the URL in .env and that the project is running (it can take a few minutes after unpausing).');
    unreachable = true;
    break;
  }
  if (error) {
    console.log(`  ok       ${table.padEnd(26)} blocked (${error.code ?? error.message})`);
  } else if (data.length === 0) {
    console.log(`  ok?      ${table.padEnd(26)} returned no rows (blocked by RLS, or empty)`);
  } else {
    exposed++;
    console.log(`  EXPOSED  ${table.padEnd(26)} logged-out visitors can read this`);
  }
}

if (unreachable) {
  process.exitCode = 2;
} else {
  console.log(exposed ? `\n${exposed} table(s) readable without logging in.` : '\nNo data readable without logging in.');
  process.exitCode = exposed ? 1 : 0;
}
