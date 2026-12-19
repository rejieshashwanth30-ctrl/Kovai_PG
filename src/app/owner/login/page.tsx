"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, BarChart3, BedDouble, ArrowLeft } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { createClient as createSupabaseClient } from "@/utils/supabase/client";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";

export default function OwnerLoginPage() {
  const router = useRouter();
  const { login } = useMarketplace();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !email.includes("@") || password.length < 6) {
      setError("Enter a valid email and password (at least 6 characters).");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const supabase = createSupabaseClient();
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr || !data.user) {
        setError(authErr?.message ?? "Invalid owner credentials.");
        return;
      }
      const verifiedRole = getRoleFromSupabaseUser(data.user);
      if (verifiedRole !== "owner" && verifiedRole !== "admin") {
        setError("This account does not have owner permissions.");
        return;
      }
      login(verifiedRole, data.user.email ?? email.trim());
      router.push("/owner/dashboard");
    } catch {
      setError("Unable to reach Supabase Auth. You can use Demo Owner Preview below.");
    } finally {
      setSubmitting(false);
    }
  }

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
          {/* Owner Onboarding Context */}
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

          {/* Login Form */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-foreground">Owner Login</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sign in to access your private Owner Dashboard.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  type="email"
                  label="Owner Email"
                  placeholder="owner@residency.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Input
                  type="password"
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {error && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  Sign in as Owner
                </Button>
              </form>

              <div className="border-t border-border pt-4 space-y-2.5">
                <p className="text-center text-xs text-secondary-text">
                  New property owner?{" "}
                  <Link href="/owner/register" className="font-semibold text-primary hover:underline">
                    Create Owner Account
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
