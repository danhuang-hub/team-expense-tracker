import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { CATEGORIES, hkd, type Status } from "@/lib/claims";
import { expensesQueryOptions } from "@/lib/expenses";

export const Route = createFileRoute("/_authenticated/analytics")({
  loader: ({ context }) => context.queryClient.ensureQueryData(expensesQueryOptions),
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-6xl px-6 py-8" role="alert">
      <p className="text-sm text-destructive">{error instanceof Error ? error.message : "Analytics could not be loaded."}</p>
    </main>
  ),
  notFoundComponent: () => <main className="mx-auto max-w-6xl px-6 py-8">No analytics found.</main>,
  head: () => ({
    meta: [
      { title: "Expense Analytics — HK Finance" },
      { name: "description", content: "Spending by category and approval status for team expense claims." },
      { property: "og:title", content: "Expense Analytics — HK Finance" },
      { property: "og:description", content: "Spending by category and approval status for team expense claims." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Analytics,
});

const bar: Record<Status, string> = { Pending: "bg-warning", Approved: "bg-success", Rejected: "bg-destructive" };

function Analytics() {
  const { data: claims } = useSuspenseQuery(expensesQueryOptions);
  const total = claims.reduce((sum, claim) => sum + claim.amount, 0);
  const byCat = CATEGORIES.map((cat) => ({ cat, sum: claims.filter((claim) => claim.category === cat).reduce((sum, claim) => sum + claim.amount, 0) }))
    .filter((item) => item.sum > 0).sort((a, b) => b.sum - a.sum);
  const max = Math.max(1, ...byCat.map((item) => item.sum));
  const byStatus = (["Pending", "Approved", "Rejected"] as Status[]).map((status) => {
    const list = claims.filter((claim) => claim.status === status);
    return { status, count: list.length, sum: list.reduce((sum, claim) => sum + claim.amount, 0) };
  });
  const decided = byStatus[1]!.count + byStatus[2]!.count;

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
      <section className="grid gap-4 sm:grid-cols-3">
        {[["Total Claimed", hkd(total)], ["Average Claim", hkd(claims.length ? total / claims.length : 0)],
          ["Approval Rate", decided ? `${Math.round((byStatus[1]!.count / decided) * 100)}%` : "—"]].map(([label, value]) => (
          <div key={label} className="rounded-lg border bg-card p-5 shadow-card">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </section>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-5 shadow-card">
          <h2 className="mb-4 font-display text-lg font-semibold">Spend by category</h2>
          <div className="space-y-3">
            {byCat.map(({ cat, sum }) => (
              <div key={cat}>
                <div className="mb-1 flex justify-between text-sm"><span>{cat}</span><span className="tabular-nums text-muted-foreground">{hkd(sum)}</span></div>
                <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-accent" style={{ width: `${(sum / max) * 100}%` }} /></div>
              </div>
            ))}
            {byCat.length === 0 && <p className="text-sm text-muted-foreground">No claims yet.</p>}
          </div>
        </section>
        <section className="rounded-lg border bg-card p-5 shadow-card">
          <h2 className="mb-4 font-display text-lg font-semibold">By status</h2>
          <div className="space-y-3">
            {byStatus.map(({ status, count, sum }) => (
              <div key={status}>
                <div className="mb-1 flex justify-between text-sm"><span>{status} · {count}</span><span className="tabular-nums text-muted-foreground">{hkd(sum)}</span></div>
                <div className="h-2 rounded-full bg-muted"><div className={`h-2 rounded-full ${bar[status]}`} style={{ width: `${total ? (sum / total) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
