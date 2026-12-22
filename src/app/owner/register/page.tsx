"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Mail } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { mapAuthError } from "@/lib/auth-errors";

export default function OwnerRegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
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
        setError(mapAuthError(loginErr, "Account created, but automatic sign-in failed. Please log in."));
        return;
      }

      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!meRes.ok) {
        setError("Account created, but session could not be established. Please allow cookies and log in.");
        return;
      }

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
            <div className="rounded-2xl border border-border bg-background p-8 shadow-[var(--shadow-subtle)] text-center space-y-3">
              <div className="h-6 w-40 mx-auto rounded skeleton-shimmer" />
              <div className="h-4 w-64 mx-auto rounded skeleton-shimmer" />
              <div className="h-10 w-full rounded-lg skeleton-shimmer mt-4" />
            </div>
          ) : ownerProvisioningEnabled === false ? (
            /* Clean provisioned-only state — NEVER show a disabled form beside an unavailable banner */
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] text-center space-y-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface text-primary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Owner Account
                </h1>
                <p className="text-sm text-secondary-text">
                  Owner accounts are currently provisioned by Kovai PG.
                </p>
                <p className="text-xs text-muted-foreground">
                  Already have an owner account? Sign in to your Owner Dashboard.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 pt-1">
                <Link href="/owner/login" className={buttonStyles("primary", "lg", "w-full")}>
                  Owner Login
                </Link>
                <Link href="/contact" className={buttonStyles("outline", "md", "w-full gap-1.5")}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Contact Kovai PG administration
                </Link>
              </div>
              <p className="text-xs text-muted-foreground pt-1">
                Need an Owner account? Our team will verify your property details and provision your access.
              </p>
            </div>
          ) : (
            /* Full self-registration form when server-side role provisioning is enabled */
            <>
              <div className="text-center">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Create Owner Account
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Register to submit your PG, hostel, or shared room for verification.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-4"
                noValidate
              >
                <Input
                  label="Owner full name"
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
                  label="Phone (kept masked publicly)"
                  placeholder="+91 98400 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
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
                  {submitting ? "Creating account..." : "Create Owner Account & Continue"}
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
