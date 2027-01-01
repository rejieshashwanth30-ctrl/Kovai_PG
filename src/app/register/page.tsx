"use client";

import { useState } from "react";
import Link from "next/link";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { mapAuthError } from "@/lib/auth-errors";
import { DEMO_COLLEGES } from "@/data/locations";
import { useLanguage } from "@/context/language-context";

export default function RegisterPage() {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeId, setCollegeId] = useState("col-psg-tech");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Please choose a password of at least 8 characters.");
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

      // Student signup — Confirm Email is OFF, so session is returned immediately
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            college_id: collegeId || null,
          },
        },
      });

      if (signUpErr) {
        setError(mapAuthError(signUpErr, "Could not create your account. Please try again."));
        return;
      }

      if (!data.user || !data.session) {
        setError(
          "Your account could not be signed in automatically. Please check if this email is already registered or try logging in."
        );
        return;
      }

      // Ensure SSR cookie is visible server-side
      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!meRes.ok) {
        setError("Account created, but session could not be established. Please log in.");
        return;
      }

      // Create Neon PostgreSQL Student profile row keyed by Supabase user.id
      const profileRes = await fetch("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: cleanName,
          collegeId: collegeId || null,
        }),
      });
      if (!profileRes.ok && profileRes.status >= 500) {
        // Non-fatal: dashboard hydrate() will safely retry profile creation on load
        console.warn("Student profile sync deferred to next load.");
      }

      window.location.assign("/");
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
              {t("auth.createAccount")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Join students and verified PG owners across Coimbatore.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
          <div className="grid grid-cols-2 rounded-lg bg-muted p-1 border border-border">
            <span className="rounded-md py-2 text-center text-xs font-semibold bg-background text-foreground shadow-sm">
              I&apos;m a Student
            </span>
            <Link
              href="/owner/register"
              className="rounded-md py-2 text-center text-xs font-semibold text-secondary-text hover:text-foreground transition-colors"
            >
              I&apos;m a PG Owner
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label={t("auth.fullName")}
              placeholder="e.g. Arjun Krishnan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
            <Input
              type="email"
              label={t("auth.email")}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              inputMode="email"
              autoComplete="email"
              required
            />
            <Select
              label="College (optional)"
              value={collegeId}
              onChange={(e) => setCollegeId(e.target.value)}
            >
              <option value="">Select your college</option>
              {DEMO_COLLEGES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} — {c.area}
                </option>
              ))}
            </Select>
            <PasswordInput
              label={t("auth.password")}
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={submitting}
              disabled={submitting}
            >
              {submitting ? t("auth.creatingAccount") : t("auth.createAccount")}
            </Button>
          </form>

          <p className="text-center text-[11px] text-muted-foreground">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-foreground">Terms</Link> and{" "}
            <Link href="/privacy" className="underline hover:text-foreground">Privacy Policy</Link>.
          </p>
        </div>

        <p className="text-center text-sm text-secondary-text">
          {t("auth.haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            {t("auth.signIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}
