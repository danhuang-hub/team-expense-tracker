import { queryOptions } from "@tanstack/react-query";

import { listExpenses } from "@/lib/expenses.functions";

export const EXPENSES_QUERY_KEY = ["expenses"] as const;

export const expensesQueryOptions = queryOptions({
  queryKey: EXPENSES_QUERY_KEY,
  queryFn: () => listExpenses(),
});
