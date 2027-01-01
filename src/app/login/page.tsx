"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Modal } from "@/components/ui/modal";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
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

function LoginForm() {
  const searchParams = useSearchParams();
  const { showToast } = useMarketplace();
  const { t } = useLanguage();
  const redirectError = mapAuthRedirectError(searchParams.get("error"));
  const nextParam = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { googleOAuthEnabled?: boolean } | null) => {
        if (active && cfg) setGoogleEnabled(Boolean(cfg.googleOAuthEnabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanEmail = email.trim();
    const nextErrors: { email?: string; password?: string } = {};
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (!password || password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }
    setErrors(nextErrors);
    setAuthError("");
    if (Object.keys(nextErrors).length > 0) return;

    if (!isSupabaseConfigured()) {
      setAuthError("Authentication service is temporarily unavailable. Please try again later.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.user || !data.session) {
        setAuthError(mapAuthError(error, "Invalid email or password."));
        return;
      }

      // Confirm server can read the SSR session cookie and resolve authoritative app_metadata.role
      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!meRes.ok) {
        setAuthError("Signed in, but your browser session could not be established. Please allow cookies and try again.");
        return;
      }
      const me = (await meRes.json()) as {
        user: { id: string; email: string; name: string; role: UserRole };
      };

      // Best-effort Neon profile recovery if this Supabase user doesn't have a DB profile row yet
      await fetch("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({}),
      }).catch(() => {});

      const target = sanitizePostAuthPath(nextParam, me.user.role);
      // Full navigation ensures Next.js proxy and Server Components receive fresh SSR auth cookies immediately
      window.location.assign(target);
    } catch (err) {
      setAuthError(mapAuthError(err, "Unable to connect. Please check your internet connection."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setAuthError("");
    if (!isSupabaseConfigured()) {
      setAuthError("Authentication service is temporarily unavailable.");
      return;
    }
    try {
      const supabase = createSupabaseClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/student/dashboard`,
        },
      });
      if (error) {
        setAuthError(mapAuthError(error, "Google sign-in is not available right now."));
      }
    } catch (err) {
      setAuthError(mapAuthError(err, "Google sign-in is not available right now."));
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
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        setForgotError(mapAuthError(error, "Could not send reset link. Please try again."));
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

  const displayedError = authError || redirectError;

  return (
    <div className="min-h-screen flex flex-col justify-center bg-surface px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <KovaiPGLogo href="/" size="lg" priority />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {t("auth.welcomeBack")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("auth.loginSubtitle")}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              type="email"
              label={t("auth.email")}
              placeholder="you@college.edu.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              inputMode="email"
              autoComplete="email"
            />
            <PasswordInput
              id="login-password"
              label={t("auth.password")}
              placeholder={t("auth.password")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="current-password"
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
                  {t("auth.forgotPassword")}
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
              {submitting ? t("auth.signingIn") : t("auth.signIn")}
            </Button>
          </form>

          {googleEnabled && (
            <>
              <div className="relative">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-background px-2 text-muted-foreground">or</span>
                </div>
              </div>

              <Button
                variant="outline"
                size="lg"
                className="w-full gap-2"
                onClick={handleGoogleLogin}
                disabled={submitting}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Continue with Google
              </Button>
            </>
          )}
        </div>

        <p className="text-center text-sm text-secondary-text">
          {t("auth.noAccount")}{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            {t("auth.signUp")}
          </Link>
        </p>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset password"
        description="Enter your registered email to receive a password reset link."
      >
        <form onSubmit={handleForgot} className="space-y-4" noValidate>
          <Input
            type="email"
            label="Email address"
            required
            placeholder="you@example.com"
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

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <LoginForm />
    </Suspense>
  );
}
