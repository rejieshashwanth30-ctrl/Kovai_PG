"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button, buttonStyles } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { getDefaultDashboardForRole, mapAuthError } from "@/lib/auth-errors";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";

export default function ResetPasswordPage() {
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [updatedRole, setUpdatedRole] = useState<"student" | "owner" | "admin" | null>(null);

  useEffect(() => {
    let active = true;
    async function checkRecoverySession() {
      if (!isSupabaseConfigured()) {
        if (active) {
          setError("Authentication service is temporarily unavailable.");
          setChecking(false);
        }
        return;
      }
      try {
        const supabase = createSupabaseClient();
        const { data } = await supabase.auth.getUser();
        if (active) {
          setHasSession(Boolean(data.user));
          setChecking(false);
        }
      } catch {
        if (active) {
          setHasSession(false);
          setChecking(false);
        }
      }
    }
    checkRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");

    if (password.length < 8) {
      setError("Please choose a password of at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseClient();
      const { data, error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr || !data.user) {
        setError(mapAuthError(updateErr, "Could not update your password. Please request a new reset link."));
        return;
      }
      setUpdatedRole(getRoleFromSupabaseUser(data.user));
    } catch (err) {
      setError(mapAuthError(err, "Unable to connect. Please check your internet connection."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-surface px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <KovaiPGLogo href="/" size="lg" priority />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Set a new password
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a strong new password for your Kovai PG account.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
          {checking ? (
            <p className="text-center text-sm text-muted-foreground">Verifying reset link…</p>
          ) : updatedRole ? (
            <div className="space-y-4 text-center">
              <p className="rounded-lg border border-success-border bg-success-subtle px-3 py-2.5 text-sm font-medium text-success">
                Your password has been updated.
              </p>
              <a
                href={getDefaultDashboardForRole(updatedRole)}
                className={buttonStyles("primary", "lg", "w-full")}
              >
                Continue to Dashboard
              </a>
            </div>
          ) : !hasSession ? (
            <div className="space-y-4 text-center">
              <p className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2.5 text-sm text-danger">
                This password reset link is invalid or has expired. Please request a new one from the login page.
              </p>
              <Link href="/login" className={buttonStyles("primary", "lg", "w-full")}>
                Back to Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <PasswordInput
                label="New password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <PasswordInput
                label="Confirm new password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger"
                >
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={submitting}>
                {submitting ? "Updating password..." : "Update password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
