import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { getOAuthCallbackTokens } from "@/lib/oauth-callback";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [
      { title: "Completing Sign-in — HK Finance" },
      { name: "description", content: "Completing secure sign-in to the team expense tracker." },
      { property: "og:title", content: "Completing Sign-in — HK Finance" },
      { property: "og:description", content: "Completing secure sign-in to the team expense tracker." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const completeSignIn = async () => {
      try {
        const tokens = getOAuthCallbackTokens(window.location.href);
        if (tokens) {
          window.history.replaceState(null, "", window.location.pathname);
          const { error } = await supabase.auth.setSession(tokens);
          if (error) throw error;
        }

        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) throw new Error("No signed-in session was returned");

        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!userData.user) throw new Error("The signed-in user could not be verified");

        if (active) await navigate({ to: "/" });
      } catch {
        if (!active) return;
        toast.error("Sign-in couldn't be completed", {
          description: "Please try again or use another sign-in method.",
        });
        await navigate({ to: "/auth" });
      }
    };

    void completeSignIn();
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <p className="text-sm text-muted-foreground">Completing sign-in…</p>
    </main>
  );
}
