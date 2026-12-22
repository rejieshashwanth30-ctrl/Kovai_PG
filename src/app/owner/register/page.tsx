"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, CheckCircle2, Mail } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { mapAuthError } from "@/lib/auth-errors";
import type { UserRole } from "@/types/domain";

export default function OwnerRegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ownerProvisioningEnabled, setOwnerProvisioningEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { ownerProvisioningEnabled?: boolean } | null) => {
        if (active) setOwnerProvisioningEnabled(Boolean(cfg?.ownerProvisioningEnabled));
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
    if (submitting || successMessage) return;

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
    if (cleanPhone) {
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
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError("Authentication service is temporarily unavailable. Please try again later.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone || null,
          password,
          confirmPassword,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? "Could not create your owner account. Please try again.");
        return;
      }

      const supabase = createSupabaseClient();
      const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (loginErr || !loginData.user || !loginData.session) {
        setError(mapAuthError(loginErr, "Account created, but automatic sign-in failed. Please log in on Owner Login."));
        return;
      }

      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!meRes.ok) {
        setError("Account created, but your browser session could not be established. Please allow cookies and sign in.");
        return;
      }
      const me = (await meRes.json()) as { user?: { role?: UserRole } };
      if (me.user?.role !== "owner") {
        await supabase.auth.signOut().catch(() => {});
        setError("Your Owner account role could not be verified. Please contact Kovai PG administration.");
        return;
      }

      const ownerRes = await fetch("/api/owner/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!ownerRes.ok) {
        setError("Account created, but we could not verify your Owner profile. Please sign in on Owner Login.");
        return;
      }
      const ownerData = (await ownerRes.json()) as { owner?: { status?: string } | null };
      if (!ownerData.owner || ownerData.owner.status === "suspended") {
        await supabase.auth.signOut().catch(() => {});
        setError("Your Owner account is not fully provisioned. Please contact Kovai PG administration.");
        return;
      }

      setSuccessMessage("Owner account created. Opening your Owner Dashboard...");
      window.location.assign("/owner/dashboard");
    } catch (err) {
      setError(mapAuthError(err, "Unable to connect. Please check your internet connection."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <div className="border-b border-border bg-background px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <KovaiPGLogo href="/" size="md" priority />
          <Link href="/owner/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-text hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Owner Login
          </Link>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          {ownerProvisioningEnabled === null ? (
            <div
              aria-busy="true"
              aria-label="Loading owner registration status"
              className="rounded-2xl border border-border bg-background p-8 shadow-[var(--shadow-subtle)] text-center space-y-3"
            >
              <div className="h-6 w-40 mx-auto rounded skeleton-shimmer" />
              <div className="h-4 w-64 mx-auto rounded skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer mt-4" />
            </div>
          ) : ownerProvisioningEnabled === false ? (
            /* Clean disabled state — NEVER show a registration form when server provisioning is unavailable */
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] text-center space-y-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface text-primary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Owner Account
                </h1>
                <p className="text-sm text-secondary-text">
                  Owner self-registration is currently unavailable.
                </p>
                <p className="text-xs text-muted-foreground">
                  Existing owners can sign in to their Owner Dashboard.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 pt-1">
                <Link href="/owner/login" className={buttonStyles("primary", "lg", "w-full")}>
                  Owner Login
                </Link>
                <Link href="/contact" className={buttonStyles("outline", "md", "w-full gap-1.5")}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Contact Kovai PG Administration
                </Link>
              </div>
            </div>
          ) : (
            /* Canonical self-registration form when server-side role provisioning is enabled */
            <>
              <div className="text-center">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Create Owner Account
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Register to list your PG, hostel, or shared room on Kovai PG.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-4"
                noValidate
              >
                <Input
                  label="Owner Full Name"
                  placeholder="e.g. Senthil Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
                <Input
                  type="email"
                  label="Email"
                  placeholder="owner@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  inputMode="email"
                  autoComplete="email"
                  required
                />
                <Input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  label="Phone Number (kept masked publicly)"
                  placeholder="+91 98400 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <PasswordInput
                  id="owner-register-password"
                  label="Password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <PasswordInput
                  id="owner-register-confirm-password"
                  label="Confirm Password"
                  placeholder="Re-enter your password"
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
                {successMessage && (
                  <p
                    role="status"
                    className="flex items-center gap-2 rounded-lg border border-success-border bg-success-subtle px-3 py-2 text-xs font-medium text-success"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{successMessage}</span>
                  </p>
                )}
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  loading={submitting}
                  disabled={submitting || Boolean(successMessage)}
                >
                  {submitting ? "Creating Owner Account..." : "Create Owner Account & Continue"}
                </Button>
              </form>

              <p className="text-center text-sm text-secondary-text">
                Already have an owner account?{" "}
                <Link href="/owner/login" className="font-semibold text-primary hover:underline">
                  Owner Login
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
