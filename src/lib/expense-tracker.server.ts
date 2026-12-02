import { createClient } from "@supabase/supabase-js";

// Server-only client for the external "expense tracker" project, where new claims are stored.
export function getExpenseTrackerClient() {
  const url = process.env["EXPENSE_TRACKER_SUPABASE_URL"];
  const key = process.env["EXPENSE_TRACKER_SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Expense tracker storage is not configured.");
  return createClient(url.trim().replace(/\/+$/, ""), key.trim(), {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
