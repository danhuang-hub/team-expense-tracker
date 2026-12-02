import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";

import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/")({
  head: () => ({
    meta: [
      { title: "Team Sign-in — HK Finance" },
      { name: "description", content: "Sign in to manage your team's shared expense claims." },
      { property: "og:title", content: "Team Sign-in — HK Finance" },
      { property: "og:description", content: "Sign in to manage your team's shared expense claims." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const input = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    setPending("email");
    const result = mode === "sign-in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
    setPending(null);

    if (result.error) {
      toast.error("Email sign-in failed", { description: result.error.message });
      return;
    }
    if (mode === "sign-up" && !result.data.session) {
      toast.success("Check your email", { description: "Confirm your email address, then return to sign in." });
      return;
    }
    await navigate({ to: "/" });
  };

  const signInWithProvider = async (provider: "google" | "lovable") => {
    setPending(provider);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth/callback`,
    });
    if (result.error) {
      setPending(null);
      toast.error("Sign-in failed", { description: "Please try again or use email sign-in." });
      return;
    }
    if (result.redirected) return;
    setPending(null);
    await navigate({ to: "/" });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
      <section className="w-full max-w-md rounded-lg border bg-card p-8 shadow-card">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Finance · Hong Kong</p>
        <h1 className="mt-2 font-display text-2xl font-semibold">Expense & Approval Tracker</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in to manage your team's shared claims.</p>

        <div className="mt-6 grid grid-cols-2 rounded-md bg-muted p-1">
          {(["sign-in", "sign-up"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setMode(item)}
              className={`rounded px-3 py-2 text-sm font-medium ${mode === item ? "bg-background shadow-card" : "text-muted-foreground"}`}
            >
              {item === "sign-in" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form onSubmit={submitEmail} className="mt-6 space-y-4">
          <label className="block space-y-1 text-sm">
            <span>Email</span>
            <input className={input} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Password</span>
            <input className={input} type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <button disabled={pending !== null} className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:opacity-90 disabled:opacity-60">
            {pending === "email" ? "Please wait…" : mode === "sign-in" ? "Sign in with email" : "Create account"}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />or continue with<span className="h-px flex-1 bg-border" />
        </div>

        <div className="space-y-3">
          <button type="button" disabled={pending !== null} onClick={() => signInWithProvider("google")} className="flex w-full items-center justify-center gap-2.5 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.07.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.57-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
            {pending === "google" ? "Connecting…" : "Continue with Google"}
          </button>
          <button type="button" disabled={pending !== null} onClick={() => signInWithProvider("lovable")} className="flex w-full items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60">
            <LovableMark />
            {pending === "lovable" ? "Connecting…" : "Continue with Lovable"}
          </button>
        </div>
      </section>
    </main>
  );
}
