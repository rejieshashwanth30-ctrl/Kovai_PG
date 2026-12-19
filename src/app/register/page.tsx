"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { createClient as createSupabaseClient } from "@/utils/supabase/client";
import { DEMO_COLLEGES } from "@/data/locations";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const { login, updateStudentProfile } = useMarketplace();
  const [accountType, setAccountType] = useState<"student" | "owner">("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeId, setCollegeId] = useState("col-psg-tech");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.includes("@") || password.length < 6) {
      setError("Please fill all fields. Password must be at least 6 characters.");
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
          data: { full_name: name.trim(), college_id: collegeId || null },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            accountType === "owner" ? "/owner/properties/new" : "/student/dashboard"
          )}`,
        },
      });
      if (signUpErr) {
        setError(signUpErr.message);
        return;
      }
      if (accountType === "student") {
        updateStudentProfile({ name: name.trim(), email: email.trim(), collegeId });
      }
      if (data.session) {
        login(accountType, email.trim(), name.trim());
        router.push(accountType === "owner" ? "/owner/properties/new" : "/student/dashboard");
      } else {
        setError("");
        router.push("/login");
      }
    } catch {
      setError("Unable to reach Supabase Auth right now.");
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
                onClick={() => setAccountType(t)}
                className={cn(
                  "rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer",
                  accountType === t ? "bg-background text-foreground shadow-sm" : "text-secondary-text"
                )}
              >
                {t === "student" ? "I'm a Student" : "I'm a PG Owner"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full name"
              placeholder={accountType === "owner" ? "e.g. Ramesh Kumar" : "e.g. Arjun Krishnan"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              type="email"
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {accountType === "student" && (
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
            <Input
              type="password"
              label="Password"
              placeholder="At least 6 characters"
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
              {accountType === "owner" ? "Create Owner Account" : "Create Account"}
            </Button>
          </form>

          <p className="text-center text-[11px] text-muted-foreground">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-foreground">Terms</Link> and{" "}
            <Link href="/privacy" className="underline hover:text-foreground">Privacy Policy</Link>.
          </p>
        </div>

        <p className="text-center text-sm text-secondary-text">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
