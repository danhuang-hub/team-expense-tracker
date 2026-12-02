import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Claim, Status } from "@/lib/claims";

const EXPENSE_COLUMNS = "id, title, category, amount, expense_date, status";
const STATUSES: Status[] = ["Pending", "Approved", "Rejected"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ExpenseRow = {
  id: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  status: string;
};

async function tracker() {
  const { getExpenseTrackerClient } = await import("@/lib/expense-tracker.server");
  return getExpenseTrackerClient();
}

const EXT_TABLE = "Expenses";
const EXT_COLUMNS = "id, title, category, amount_hkd, expense_date, status, created_at";
type ExtRow = { id: string; title: string | null; category: string | null; amount_hkd: number | null; expense_date: string | null; status: string | null; created_at: string };
function extToRow(r: ExtRow): ExpenseRow & { created_at: string } {
  return { id: r.id, title: r.title ?? "", category: r.category ?? "", amount: Number(r.amount_hkd ?? 0), expense_date: r.expense_date ?? "", status: r.status ?? "Pending", created_at: r.created_at };
}

function toClaim(row: ExpenseRow): Claim {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    amount: Number(row.amount),
    date: row.expense_date,
    status: row.status as Status,
  };
}

export const listExpenses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Claim[]> => {
    const [cloud, external] = await Promise.all([
      context.supabase.from("expenses").select(`${EXPENSE_COLUMNS}, created_at`),
      (await tracker()).from(EXT_TABLE).select(EXT_COLUMNS),
    ]);
    if (cloud.error) throw cloud.error;
    if (external.error) throw external.error;
    const rows = [...(external.data as ExtRow[]).map(extToRow), ...cloud.data];
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return rows.map(toClaim);
  });

export const createExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { title: string; category: string; amount: number; date: string }) => {
    const title = input.title.trim();
    const category = input.category.trim();
    if (!title || title.length > 200 || !category || !Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("Please provide a title, category, and positive amount.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Please provide a valid expense date.");
    return { ...input, title, category };
  })
  .handler(async ({ data, context }): Promise<Claim> => {
    const { data: row, error } = await (await tracker())
      .from(EXT_TABLE)
      .insert({
        title: data.title,
        category: data.category,
        amount_hkd: data.amount,
        expense_date: data.date,
        status: "Pending",
        submitted_by: context.userId,
      })
      .select(EXT_COLUMNS)
      .single();

    if (error) throw error;
    return toClaim(extToRow(row as ExtRow));
  });

export const updateExpenseStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: Status }) => {
    if (!UUID_PATTERN.test(input.id)) throw new Error("Invalid expense ID.");
    if (!STATUSES.includes(input.status)) throw new Error("Invalid expense status.");
    return input;
  })
  .handler(async ({ data, context }): Promise<Claim> => {
    const ext = await (await tracker())
      .from(EXT_TABLE)
      .update({ status: data.status })
      .eq("id", data.id)
      .select(EXT_COLUMNS);
    if (ext.error) throw ext.error;
    if (ext.data.length) return toClaim(extToRow(ext.data[0] as ExtRow));

    const { data: row, error } = await context.supabase
      .from("expenses")
      .update({ status: data.status })
      .eq("id", data.id)
      .select(EXPENSE_COLUMNS)
      .single();
    if (error) throw error;
    return toClaim(row);
  });

export const updateExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; title: string; category: string; amount: number; date: string }) => {
    if (!UUID_PATTERN.test(input.id)) throw new Error("Invalid expense ID.");
    const title = input.title.trim();
    const category = input.category.trim();
    if (!title || title.length > 200 || !category || !Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("Please provide a title, category, and positive amount.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Please provide a valid expense date.");
    return { ...input, title, category };
  })
  .handler(async ({ data, context }): Promise<Claim> => {
    const ext = await (await tracker())
      .from(EXT_TABLE)
      .update({
        title: data.title,
        category: data.category,
        amount_hkd: data.amount,
        expense_date: data.date,
      })
      .eq("id", data.id)
      .select(EXT_COLUMNS);
    if (ext.error) throw ext.error;
    if (ext.data.length) return toClaim(extToRow(ext.data[0] as ExtRow));

    const { data: row, error } = await context.supabase
      .from("expenses")
      .update({
        title: data.title,
        category: data.category,
        amount: data.amount,
        expense_date: data.date,
      })
      .eq("id", data.id)
      .select(EXPENSE_COLUMNS)
      .single();
    if (error) throw error;
    return toClaim(row);
  });

export const deleteExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!UUID_PATTERN.test(input.id)) throw new Error("Invalid expense ID.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const ext = await (await tracker()).from(EXT_TABLE).delete().eq("id", data.id);
    if (ext.error) throw ext.error;
    const { error } = await context.supabase.from("expenses").delete().eq("id", data.id);
    if (error) throw error;
    return { id: data.id };
  });
