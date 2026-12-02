import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

const tab = "relative px-1 py-4 text-sm font-medium transition-colors";

export function TopNav() {
  const navigate = useNavigate();

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Couldn't sign out", { description: "Please try again." });
      return;
    }
    await navigate({ to: "/auth" });
  };

  return (
    <header className="sticky top-0 z-10 bg-primary text-primary-foreground shadow-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 px-6">
        <div className="py-3">
          <p className="text-[10px] uppercase tracking-[0.2em] opacity-70">Finance · Hong Kong</p>
          <p className="font-display text-lg font-semibold">Expense & Approval Tracker</p>
        </div>
        <div className="flex items-center gap-6">
          <nav className="flex gap-6" aria-label="Main navigation">
            {([["/", "Submit & Manage"], ["/analytics", "Analytics"]] as const).map(([to, label]) => (
              <Link key={to} to={to} activeOptions={{ exact: true }}
                className={tab}
                activeProps={{ className: "opacity-100 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent" }}
                inactiveProps={{ className: "opacity-70 hover:opacity-100" }}>
                {label}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={signOut} className="rounded-md border border-primary-foreground/30 px-3 py-1.5 text-xs font-medium hover:bg-primary-foreground/10">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
