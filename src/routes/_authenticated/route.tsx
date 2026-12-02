import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { TopNav } from "@/components/TopNav";
import { supabase } from "@/integrations/supabase/client";
import { canManageExpenses } from "@/lib/expense-access";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !canManageExpenses(data.user?.id)) throw redirect({ to: "/auth" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <>
      <TopNav />
      <Outlet />
    </>
  );
}
