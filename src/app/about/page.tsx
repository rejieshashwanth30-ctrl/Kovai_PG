import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About Us",
  description: "Making accommodation search simpler for students in Coimbatore.",
};

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-12">
        <section className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">About Us</p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Making accommodation search simpler for students in Kovai.
          </h1>
          <p className="text-base font-medium text-foreground">
            Moving to a new city should be exciting — not a search for a place to stay.
          </p>
          <p className="text-sm sm:text-base leading-relaxed text-secondary-text">
            Kovai PG was created around a simple idea: students should be able to discover suitable accommodation without depending on scattered information, outdated posts and endless phone calls.
          </p>
          <p className="text-sm sm:text-base leading-relaxed text-secondary-text">
            We bring PGs, hostels and student-friendly rooms into one organized platform where users can explore location, rent, facilities, availability and owner information before making a decision.
          </p>
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-6 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-primary">Our Mission</h2>
            <p className="text-base font-semibold text-foreground leading-snug">
              Make finding a student stay in Coimbatore simpler, clearer and more trustworthy.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-6 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-primary">Our Vision</h2>
            <p className="text-sm leading-relaxed text-secondary-text">
              Build a reliable accommodation discovery network that can eventually serve students across cities.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Explore stays across Coimbatore</h2>
            <p className="mt-1 text-sm text-muted-foreground">Find. Compare. Stay.</p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link href="/explore" className={buttonStyles("primary", "md")}>Explore PGs</Link>
            <Link href="/owner/login" className={buttonStyles("outline", "md")}>List Your PG</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
