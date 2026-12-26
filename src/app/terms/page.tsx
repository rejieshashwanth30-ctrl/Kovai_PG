import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-14 sm:px-6 space-y-8">
        <header className="space-y-2 border-b border-border pb-5">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Terms of Use</h1>
          <p className="text-xs text-muted-foreground">Last updated: December 26, 2026</p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-secondary-text">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Marketplace Role</h2>
            <p>
              Kovai PG is a discovery marketplace connecting students with independent PG, hostel, and room owners in
              Coimbatore. Kovai PG does not own, manage, inspect on an ongoing basis, collect rent on, or guarantee
              listed accommodations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Listing Verification Disclaimer</h2>
            <p>
              Every new listing enters an administrator review queue before becoming publicly visible. While the
              &ldquo;Verified&rdquo; badge indicates that submitted details and photos were reviewed at the time of
              approval, availability, rent, deposits, food, utilities, and house rules are supplied by property owners
              and may change afterward.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Owner Responsibilities</h2>
            <p>
              Property owners must provide accurate location, gender category, pricing, room availability, and real
              photographs of the property they are authorized to list. Misleading listings, duplicate spam, impersonation,
              or brokers disguising themselves as direct owners may result in listing removal or account suspension.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Student Safety &amp; Due Diligence</h2>
            <p>
              Always visit the property in person, verify identity and ownership documents, confirm current room
              availability, and read the rental agreement carefully before paying any advance or security deposit.
              Kovai PG does not process online bookings or security deposits.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">5. Reviews, Reports &amp; Account Suspension</h2>
            <p>
              Reviews may only be submitted by authenticated users who have sent a genuine enquiry for that property
              (one review per user per listing). Kovai PG reserves the right to remove abusive content, suspend accounts
              that violate these terms, and modify or discontinue platform features at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">6. Contact</h2>
            <p>
              For questions, policy reports, or support, contact{" "}
              <a href="mailto:support@kovaipg.in" className="font-medium text-primary hover:underline">
                support@kovaipg.in
              </a>{" "}
              or visit our{" "}
              <Link href="/contact" className="font-medium text-primary hover:underline">
                Contact page
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
