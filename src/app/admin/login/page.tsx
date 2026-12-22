"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import {
  mapAuthError,
  mapAuthRedirectError,
  sanitizePostAuthPath,
} from "@/lib/auth-errors";
import type { UserRole } from "@/types/domain";

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const redirectError = mapAuthRedirectError(searchParams.get("error"));
  const nextParam = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || password.length < 6) {
      setError("Enter a valid administrator email and password.");
      return;
    }

    if (!isSupabaseConfigured()) {
      setError("Authentication service is temporarily unavailable. Please try again later.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const supabase = createSupabaseClient();
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authErr || !data.user || !data.session) {
        setError(mapAuthError(authErr, "Invalid email or password."));
        return;
      }

      // Strictly confirm server-managed app_metadata.role === "admin"
      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!meRes.ok) {
        setError("Signed in, but your browser session could not be established. Please allow cookies and try again.");
        return;
      }

      const me = (await meRes.json()) as {
        user?: { role?: UserRole };
      };
      if (me.user?.role !== "admin") {
        await supabase.auth.signOut().catch(() => {});
        setError("This account does not have Administrator access.");
        return;
      }

      const target = sanitizePostAuthPath(
        nextParam && nextParam.startsWith("/admin") ? nextParam : "/admin",
        "admin"
      );
      window.location.assign(target);
    } catch (err) {
      setError(mapAuthError(err, "Unable to connect. Please check your internet connection."));
    } finally {
      setSubmitting(false);
    }
  }

  const displayedError = error || redirectError;

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <div className="border-b border-border bg-background px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <KovaiPGLogo href="/" size="md" priority />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-text hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Kovai PG
          </Link>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-primary-subtle text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  Admin Login
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Restricted platform management access for Kovai PG administrators.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                type="email"
                label="Admin Email"
                placeholder="admin@kovaipg.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                inputMode="email"
                autoComplete="email"
                required
              />
              <PasswordInput
                id="admin-login-password"
                label="Password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              {displayedError && (
                <p
                  role="alert"
                  className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger"
                >
                  {displayedError}
                </p>
              )}
              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={submitting}
                disabled={submitting}
              >
                {submitting ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <p className="text-center text-[11px] text-muted-foreground">
              Authorization is verified strictly server-side via Supabase Auth.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <AdminLoginForm />
    </Suspense>
  );
}
