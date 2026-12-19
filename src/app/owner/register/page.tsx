"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { createClient as createSupabaseClient } from "@/utils/supabase/client";

export default function OwnerRegisterPage() {
  const router = useRouter();
  const { login } = useMarketplace();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.includes("@") || password.length < 6) {
      setError("Please fill all required fields. Password must be at least 6 characters.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const supabase = createSupabaseClient();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: name.trim(), phone: phone.trim() || null },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/owner/properties/new`,
        },
      });
      if (signUpErr) {
        setError(signUpErr.message);
        return;
      }
      if (data.session) {
        login("owner", email.trim(), name.trim());
        router.push("/owner/properties/new");
      } else {
        router.push("/owner/login");
      }
    } catch {
      setError("Unable to reach Supabase Auth right now.");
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
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Create Owner Account
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Register to submit your PG, hostel, or shared room for verification.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-background p-6 sm:p-8 shadow-[var(--shadow-subtle)] space-y-4">
            <Input label="Owner full name" placeholder="e.g. Senthil Kumar" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input type="email" label="Email" placeholder="owner@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input type="tel" inputMode="tel" autoComplete="tel" label="Phone (kept masked publicly)" placeholder="+91 98400 00000" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Input type="password" label="Password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
            <Button type="submit" size="lg" className="w-full" loading={submitting}>
              Create Owner Account &amp; Continue
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Demo onboarding — Supabase Auth enforces server-side owner verification in production.
            </p>
          </form>

          <p className="text-center text-sm text-secondary-text">
            Already have an owner account?{" "}
            <Link href="/owner/login" className="font-semibold text-primary hover:underline">
              Owner Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
