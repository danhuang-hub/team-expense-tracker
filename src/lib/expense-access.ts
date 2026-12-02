export function canManageExpenses(userId: string | undefined): boolean {
  return Boolean(userId);
}
