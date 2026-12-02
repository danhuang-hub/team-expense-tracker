import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format, parse } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CATEGORIES, hkd, type Claim, type Status } from "@/lib/claims";
import { EXPENSES_QUERY_KEY, expensesQueryOptions } from "@/lib/expenses";
import { createExpense, deleteExpense, updateExpense, updateExpenseStatus } from "@/lib/expenses.functions";
import { cn } from "@/lib/utils";

const emptyForm = () => ({ title: "", category: "Travel", amount: "", date: format(new Date(), "yyyy-MM-dd") });

export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(expensesQueryOptions),
  errorComponent: ({ error }) => (
    <main className="mx-auto max-w-6xl px-6 py-8" role="alert">
      <p className="text-sm text-destructive">{error instanceof Error ? error.message : "Expenses could not be loaded."}</p>
    </main>
  ),
  notFoundComponent: () => <main className="mx-auto max-w-6xl px-6 py-8">No expenses found.</main>,
  head: () => ({
    meta: [
      { title: "Expense & Approval Tracker — HK Finance" },
      { name: "description", content: "Submit, review and approve team expense claims in HKD." },
      { property: "og:title", content: "Expense & Approval Tracker — HK Finance" },
      { property: "og:description", content: "Submit, review and approve team expense claims in HKD." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: claims } = useSuspenseQuery(expensesQueryOptions);
  const queryClient = useQueryClient();
  const createExpenseFn = useServerFn(createExpense);
  const updateExpenseFn = useServerFn(updateExpense);
  const updateExpenseStatusFn = useServerFn(updateExpenseStatus);
  const deleteExpenseFn = useServerFn(deleteExpense);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState("");
  const selectedDate = form.date ? parse(form.date, "yyyy-MM-dd", new Date()) : undefined;
  const isCorrecting = editingId !== null;

  const stats = useMemo(() => ({
    pending: claims.filter((claim) => claim.status === "Pending").reduce((total, claim) => total + claim.amount, 0),
    approved: claims.filter((claim) => claim.status === "Approved").reduce((total, claim) => total + claim.amount, 0),
    count: claims.length,
  }), [claims]);

  const createMutation = useMutation({
    mutationFn: createExpenseFn,
    onSuccess: (claim) => {
      queryClient.setQueryData<Claim[]>(EXPENSES_QUERY_KEY, (current = []) => [claim, ...current]);
      setForm(emptyForm());
      toast.success("Expense submitted", { description: `${claim.title} was saved for approval.` });
    },
    onError: () => {
      setError("We couldn't save your expense. Please try again.");
      toast.error("Expense wasn't saved", { description: "Please check your connection and try again." });
    },
  });

  const correctMutation = useMutation({
    mutationFn: updateExpenseFn,
    onSuccess: (updated) => {
      queryClient.setQueryData<Claim[]>(EXPENSES_QUERY_KEY, (current = []) =>
        current.map((claim) => claim.id === updated.id ? updated : claim),
      );
      setEditingId(null);
      setForm(emptyForm());
      toast.success("Expense corrected", { description: `${updated.title} was updated.` });
    },
    onError: () => {
      setError("We couldn't save your correction. Please try again.");
      toast.error("Correction wasn't saved", { description: "Please check your connection and try again." });
    },
  });

  const statusMutation = useMutation({
    mutationFn: updateExpenseStatusFn,
    onSuccess: (updated) => {
      queryClient.setQueryData<Claim[]>(EXPENSES_QUERY_KEY, (current = []) =>
        current.map((claim) => claim.id === updated.id ? updated : claim),
      );
      toast.success(`Expense ${updated.status.toLowerCase()}`, { description: updated.title });
    },
    onError: () => toast.error("Status wasn't updated", { description: "Please try again." }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExpenseFn,
    onSuccess: ({ id }) => {
      queryClient.setQueryData<Claim[]>(EXPENSES_QUERY_KEY, (current = []) => current.filter((claim) => claim.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setForm(emptyForm());
      }
      toast.success("Expense deleted");
    },
    onError: () => toast.error("Expense wasn't deleted", { description: "Please try again." }),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const amount = parseFloat(form.amount);
    if (!form.title.trim() || !(amount > 0) || !form.date) {
      setError("Please fill in all fields with a valid amount.");
      return;
    }
    setError("");
    const payload = {
      title: form.title,
      category: form.category ?? CATEGORIES[0] ?? "Other",
      amount,
      date: form.date,
    };
    if (editingId) {
      correctMutation.mutate({ data: { id: editingId, ...payload } });
      return;
    }
    createMutation.mutate({ data: payload });
  };

  const startCorrection = (claim: Claim) => {
    setEditingId(claim.id);
    setError("");
    setForm({
      title: claim.title,
      category: claim.category || CATEGORIES[0] || "Other",
      amount: String(claim.amount),
      date: claim.date || format(new Date(), "yyyy-MM-dd"),
    });
  };

  const cancelCorrection = () => {
    setEditingId(null);
    setError("");
    setForm(emptyForm());
  };

  const setStatus = (id: string, status: Status) => statusMutation.mutate({ data: { id, status } });
  const removeClaim = (claim: Claim) => {
    if (window.confirm(`Delete “${claim.title}”? This cannot be undone.`)) {
      deleteMutation.mutate({ data: { id: claim.id } });
    }
  };
  const isRowBusy = (id: string) =>
    (statusMutation.isPending && statusMutation.variables.data.id === id) ||
    (deleteMutation.isPending && deleteMutation.variables.data.id === id) ||
    (correctMutation.isPending && correctMutation.variables.data.id === id);
  const formBusy = createMutation.isPending || correctMutation.isPending;

  const badge: Record<Status, string> = {
    Pending: "bg-warning/15 text-warning",
    Approved: "bg-success/15 text-success",
    Rejected: "bg-destructive/15 text-destructive",
  };
  const input = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <section className="grid gap-4 sm:grid-cols-3">
          {[["Total Pending", hkd(stats.pending)], ["Approved HKD", hkd(stats.approved)], ["Claims Count", String(stats.count)]].map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-card p-5 shadow-card">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-card-foreground">{value}</p>
            </div>
          ))}
        </section>
        <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
          <form onSubmit={submit} className="h-fit space-y-4 rounded-lg border bg-card p-5 shadow-card">
            <h2 className="font-display text-lg font-semibold">{isCorrecting ? "Correct expense" : "Submit expense"}</h2>
            {isCorrecting && <p className="text-sm text-muted-foreground">Update the submitted details, then save the correction.</p>}
            <label className="block space-y-1 text-sm"><span>Title</span>
              <input className={input} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Client dinner" /></label>
            <label className="block space-y-1 text-sm"><span>Category</span>
              <select className={input} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
            <label className="block space-y-1 text-sm"><span>Amount (HKD)</span>
              <input className={input} type="number" min="0" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="0.00" /></label>
            <div className="block space-y-1 text-sm">
              <span id="submission-date-label">Submission date</span>
              <Popover open={dateOpen} onOpenChange={setDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    aria-labelledby="submission-date-label"
                    className={cn(
                      "w-full justify-start px-3 py-2 font-normal shadow-none",
                      !form.date && "text-muted-foreground",
                    )}
                  >
                    <CalendarIcon className="size-4 opacity-70" />
                    {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    {...(selectedDate ? { defaultMonth: selectedDate } : {})}
                    onSelect={(date) => {
                      if (!date) return;
                      setForm({ ...form, date: format(date, "yyyy-MM-dd") });
                      setDateOpen(false);
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-col gap-2">
              <button disabled={formBusy} className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
                {formBusy
                  ? (isCorrecting ? "Saving…" : "Submitting…")
                  : (isCorrecting ? "Save correction" : "Submit claim")}
              </button>
              {isCorrecting && (
                <button type="button" disabled={formBusy} onClick={cancelCorrection} className="w-full rounded-md border border-input px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted disabled:opacity-60">
                  Cancel
                </button>
              )}
            </div>
          </form>
          <section className="overflow-x-auto rounded-lg border bg-card shadow-card">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-4 py-3">Title</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr key={claim.id} className="border-t">
                    <td className="px-4 py-3 font-medium">{claim.title}</td>
                    <td className="px-4 py-3 text-muted-foreground">{claim.category}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">{claim.date}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{hkd(claim.amount)}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[claim.status]}`}>{claim.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex min-w-[16rem] flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          disabled={isRowBusy(claim.id)}
                          onClick={() => startCorrection(claim)}
                          aria-pressed={editingId === claim.id}
                          className={cn(
                            "rounded-md px-3 py-1 text-xs font-medium disabled:opacity-60",
                            editingId === claim.id
                              ? "bg-accent text-accent-foreground"
                              : "border border-accent bg-accent/10 text-accent hover:bg-accent/20",
                          )}
                        >
                          Correct
                        </button>
                        {claim.status === "Pending" ? (
                          <>
                            <button type="button" disabled={isRowBusy(claim.id)} onClick={() => setStatus(claim.id, "Approved")} className="rounded-md bg-success px-3 py-1 text-xs font-medium text-success-foreground hover:opacity-90 disabled:opacity-60">Approve</button>
                            <button type="button" disabled={isRowBusy(claim.id)} onClick={() => setStatus(claim.id, "Rejected")} className="rounded-md border border-destructive px-3 py-1 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-60">Reject</button>
                          </>
                        ) : (
                          <button type="button" disabled={isRowBusy(claim.id)} onClick={() => setStatus(claim.id, "Pending")} className="rounded-md border border-input px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-60">Undo</button>
                        )}
                        <button type="button" disabled={isRowBusy(claim.id)} onClick={() => removeClaim(claim)} className="rounded-md bg-destructive px-3 py-1 text-xs font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-60">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {claims.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No claims yet.</td></tr>}
              </tbody>
            </table>
          </section>
        </div>
      </main>
    </div>
  );
}
