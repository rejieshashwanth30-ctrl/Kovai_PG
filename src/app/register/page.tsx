"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button, buttonStyles } from "@/components/ui/button";
import { Building2, Mail } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { mapAuthError } from "@/lib/auth-errors";
import { DEMO_COLLEGES } from "@/data/locations";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const [accountType, setAccountType] = useState<"student" | "owner">("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [collegeId, setCollegeId] = useState("col-psg-tech");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ownerProvisioningEnabled, setOwnerProvisioningEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { ownerProvisioningEnabled?: boolean } | null) => {
        if (active && cfg) setOwnerProvisioningEnabled(Boolean(cfg.ownerProvisioningEnabled));
      })
      .catch(() => {
        if (active) setOwnerProvisioningEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (accountType === "owner" && cleanPhone) {
      const digits = cleanPhone.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) {
        setError("Please enter a valid phone number (10–15 digits).");
        return;
      }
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

      if (accountType === "owner") {
        // Server-side owner creation sets trusted app_metadata.role = "owner"
        const res = await fetch("/api/auth/register-owner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone || null,
            password,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(payload.error ?? "Could not create your owner account. Please try again.");
          return;
        }

        // Sign in immediately so SSR session cookie carries app_metadata.role = "owner"
        const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (loginErr || !loginData.user || !loginData.session) {
          setError(mapAuthError(loginErr, "Account created, but automatic sign-in failed. Please log in."));
          return;
        }

        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!meRes.ok) {
          setError("Account created, but session could not be established. Please allow cookies and sign in.");
          return;
        }

        window.location.assign("/owner/dashboard");
        return;
      }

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

      window.location.assign("/student/dashboard");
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
              Create your account
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Join students and verified PG owners across Coimbatore.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
          <div className="grid grid-cols-2 rounded-lg bg-muted p-1 border border-border">
            {(["student", "owner"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setAccountType(t);
                  setError("");
                }}
                className={cn(
                  "rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer",
                  accountType === t ? "bg-background text-foreground shadow-sm" : "text-secondary-text"
                )}
              >
                {t === "student" ? "I'm a Student" : "I'm a PG Owner"}
              </button>
            ))}
          </div>

          {accountType === "owner" && ownerProvisioningEnabled === null ? (
            <div className="py-8 space-y-3">
              <div className="h-5 w-44 mx-auto rounded skeleton-shimmer" />
              <div className="h-4 w-60 mx-auto rounded skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer" />
            </div>
          ) : accountType === "owner" && ownerProvisioningEnabled === false ? (
            <div className="py-4 text-center space-y-4">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-primary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-foreground">Owner Account</h2>
                <p className="text-sm text-secondary-text">
                  Owner accounts are currently provisioned by Kovai PG.
                </p>
                <p className="text-xs text-muted-foreground">
                  Already have an owner account? Sign in to your Owner Dashboard.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <Link href="/owner/login" className={buttonStyles("primary", "lg", "w-full")}>
                  Owner Login
                </Link>
                <Link href="/contact" className={buttonStyles("outline", "md", "w-full gap-1.5")}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Contact Kovai PG administration
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Full name"
                placeholder={accountType === "owner" ? "e.g. Ramesh Kumar" : "e.g. Arjun Krishnan"}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
              <Input
                type="email"
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                inputMode="email"
                autoComplete="email"
                required
              />
              {accountType === "owner" ? (
                <Input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  label="Phone (kept masked publicly)"
                  placeholder="+91 98400 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              ) : (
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
              )}
              <PasswordInput
                label="Password"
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
                {submitting
                  ? "Creating account..."
                  : accountType === "owner"
                    ? "Create Owner Account"
                    : "Create Account"}
              </Button>
            </form>
          )}

          <p className="text-center text-[11px] text-muted-foreground">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-foreground">Terms</Link> and{" "}
            <Link href="/privacy" className="underline hover:text-foreground">Privacy Policy</Link>.
          </p>
        </div>

        <p className="text-center text-sm text-secondary-text">
          Already have an account?{" "}
          <Link
            href={accountType === "owner" ? "/owner/login" : "/login"}
            className="font-semibold text-primary hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
