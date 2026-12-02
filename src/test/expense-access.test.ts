import { describe, expect, it } from "vitest";

import { canManageExpenses } from "@/lib/expense-access";

describe("Expense access", () => {
  it("allows signed-in teammates and denies signed-out visitors", () => {
    expect(canManageExpenses("34043f5c-b4ef-4885-924c-a343431fd6b0")).toBe(true);
    expect(canManageExpenses(undefined)).toBe(false);
  });
});
