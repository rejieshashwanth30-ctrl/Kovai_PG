"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, BarChart3, BedDouble, ArrowLeft } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Modal } from "@/components/ui/modal";
import { useMarketplace } from "@/context/marketplace-context";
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

function OwnerLoginForm() {
  const searchParams = useSearchParams();
  const { showToast } = useMarketplace();
  const redirectError = mapAuthRedirectError(searchParams.get("error"));
  const nextParam = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || password.length < 6) {
      setError("Enter a valid email and password (at least 6 characters).");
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

      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!meRes.ok) {
        setError("Signed in, but your browser session could not be established. Please allow cookies and try again.");
        return;
      }

      const me = (await meRes.json()) as {
        user: { id: string; email: string; name: string; role: UserRole };
      };
      if (me.user.role !== "owner" && me.user.role !== "admin") {
        await supabase.auth.signOut().catch(() => {});
        setError("This account does not have Owner access. Please use Student Login instead.");
        return;
      }

      // Verify Owner record exists in Neon & is active (do NOT silently create owner records client-side)
      if (me.user.role === "owner") {
        const ownerRes = await fetch("/api/owner/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!ownerRes.ok) {
          await supabase.auth.signOut().catch(() => {});
          setError("Your Owner account is not fully provisioned. Please contact Kovai PG administration.");
          return;
        }
        const ownerData = (await ownerRes.json()) as { owner?: { status?: string } | null };
        if (!ownerData.owner) {
          await supabase.auth.signOut().catch(() => {});
          setError("Your Owner account is not fully provisioned. Please contact Kovai PG administration.");
          return;
        }
        if (ownerData.owner.status === "suspended") {
          await supabase.auth.signOut().catch(() => {});
          setError("This owner account is currently suspended. Please contact Kovai PG administration.");
          return;
        }
      }

      // OLX-style marketplace: Owner lands on public Kovai PG website unless a specific destination was requested.
      const target = sanitizePostAuthPath(nextParam, me.user.role);
      window.location.assign(target);
    } catch (err) {
      setError(mapAuthError(err, "Unable to connect. Please check your internet connection."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    if (forgotSubmitting) return;
    setForgotError("");
    setForgotMessage("");

    const cleanEmail = forgotEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setForgotError("Please enter a valid email address.");
      return;
    }

    setForgotSubmitting(true);
    try {
      const supabase = createSupabaseClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (resetErr) {
        setForgotError(mapAuthError(resetErr, "Could not send reset link. Please try again."));
        return;
      }
      setForgotMessage("If an account exists for that email, a password reset link has been sent.");
      showToast({
        title: "Password reset requested",
        description: "Check your email for the reset link.",
        variant: "success",
      });
    } catch (err) {
      setForgotError(mapAuthError(err, "Unable to connect. Please check your internet connection."));
    } finally {
      setForgotSubmitting(false);
    }
  }

  const displayedError = error || redirectError;

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <div className="border-b border-border bg-background px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <KovaiPGLogo href="/" size="md" priority />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-text hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to Kovai PG
          </Link>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="grid w-full max-w-4xl gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Owner Portal Access
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground leading-tight">
              List your PG and reach students across Coimbatore.
            </h1>
            <p className="text-sm leading-relaxed text-secondary-text">
              Manage your rooms, keep bed availability current, respond to student enquiries directly, and track views and saves without broker commissions.
            </p>
            <ul className="space-y-3 pt-2 text-sm text-foreground">
              <li className="flex items-start gap-2.5">
                <BedDouble className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                <span>Update available beds in seconds with fresh timestamps.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <BarChart3 className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                <span>See real views, saves, WhatsApp clicks, and enquiries.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <BadgeCheck className="h-4 w-4 mt-0.5 text-success shrink-0" />
                <span>Earn the Verified Property badge after admin review.</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-foreground">Owner Login</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sign in to access your private Owner Dashboard.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  type="email"
                  label="Owner Email"
                  placeholder="owner@residency.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  inputMode="email"
                  autoComplete="email"
                  required
                />
                <PasswordInput
                  id="owner-login-password"
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  labelTrailing={
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        setForgotError("");
                        setForgotMessage("");
                        setForgotOpen(true);
                      }}
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  }
                />
                {displayedError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger"
                  >
                    {displayedError}
                  </p>
                )}
                <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={submitting}>
                  {submitting ? "Signing in..." : "Sign in as Owner"}
                </Button>
              </form>

              <div className="border-t border-border pt-4 space-y-2.5">
                <p className="text-center text-xs text-secondary-text">
                  New property owner?{" "}
                  <Link href="/owner/register" className="font-semibold text-primary hover:underline">
                    Create Owner Account
                  </Link>
                </p>
                <p className="text-center text-xs text-muted-foreground">
                  Looking for a PG?{" "}
                  <Link href="/login" className="font-medium text-foreground hover:underline">
                    Student Login
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset password"
        description="Enter your registered owner email to receive a password reset link."
      >
        <form onSubmit={handleForgot} className="space-y-4" noValidate>
          <Input
            type="email"
            label="Email address"
            required
            placeholder="owner@example.com"
            inputMode="email"
            autoComplete="email"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
          />
          {forgotError && (
            <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
              {forgotError}
            </p>
          )}
          {forgotMessage && (
            <p className="rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-xs font-medium text-success">
              {forgotMessage}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setForgotOpen(false)}>
              Close
            </Button>
            <Button type="submit" className="flex-1" loading={forgotSubmitting} disabled={forgotSubmitting}>
              {forgotSubmitting ? "Sending..." : "Send reset link"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function OwnerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <OwnerLoginForm />
    </Suspense>
  );
}
