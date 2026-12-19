import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-14 sm:px-6 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Terms of Use</h1>
        <p className="text-xs text-muted-foreground">Last updated: December 2026</p>
        <div className="space-y-4 text-sm leading-relaxed text-secondary-text">
          <p>
            Kovai PG is a discovery marketplace connecting students with independent PG, hostel, and room owners in Coimbatore. Kovai PG does not own, manage, or collect rent on listed accommodations.
          </p>
          <p>
            Availability, monthly rent, deposits, and house rules are provided by property owners and may change. Always visit the property in person and read the rental agreement before transferring any deposit.
          </p>
          <p>
            Listings that misrepresent photos, location, or availability, or brokers disguising themselves as direct owners, may be suspended or removed without prior notice.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
