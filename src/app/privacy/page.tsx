import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-14 sm:px-6 space-y-8">
        <header className="space-y-2 border-b border-border pb-5">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Privacy Policy</h1>
          <p className="text-xs text-muted-foreground">Last updated: December 26, 2026</p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-secondary-text">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Information We Collect</h2>
            <p>
              We collect only the information needed to operate the Kovai PG accommodation discovery marketplace:
              account details (name, email, role managed server-side), optional phone numbers, student preferences
              (college, area, budget, sharing preference), property listing details and uploaded photographs,
              enquiries, saved shortlists, listing reports, reviews, and support messages submitted through our contact form.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Why We Use This Information</h2>
            <p>
              Your data is used to authenticate your account, display verified PG and hostel listings, route student
              enquiries to the right property owner, notify users about enquiry responses and verification updates,
              prevent spam and abuse, and improve Coimbatore discovery relevance.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Owner &amp; Student Contact Privacy</h2>
            <p>
              Owner phone numbers and raw WhatsApp references are never returned in public marketplace APIs and remain
              masked on public property pages to prevent scraping. Authenticated users may initiate WhatsApp contact
              through a rate-limited server redirect. Student phone numbers, if voluntarily added to a student profile,
              are never published publicly and are shared only with the specific property owner to whom the student
              submits an enquiry.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Image Uploads</h2>
            <p>
              Property photographs uploaded by owners are validated for file size and image content before being stored
              in Supabase Storage. Pending or rejected listing URLs are withheld from public marketplace endpoints until
              an administrator approves the listing.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">5. Cookies, Sessions &amp; Analytics</h2>
            <p>
              Kovai PG uses secure session cookies strictly required for authentication via Supabase Auth, and a
              first-party random anonymous visitor cookie (<code>kovaipg_vid</code>) solely to measure aggregate
              website traffic and live platform activity inside the administrator portal without collecting your name,
              email, phone number, IP address, or cross-site tracking data. Your browser may also store recent searches
              and recently viewed listing IDs locally on your device for convenience. We track aggregated listing
              interactions (views, saves, enquiries, and contact clicks) without selling personal data to third-party
              advertisers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">6. Third-Party Services</h2>
            <p>
              Kovai PG relies on Supabase (authentication and image storage), Neon PostgreSQL (database storage),
              Vercel (application hosting), and OpenStreetMap/Leaflet (interactive maps).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">7. Retention, Deletion &amp; Contact</h2>
            <p>
              We retain account and listing data for as long as your account remains active or as required for moderation
              and abuse prevention. To request correction or deletion of your personal data, or to raise a privacy
              concern, email{" "}
              <a href="mailto:support@kovaipg.in" className="font-medium text-primary hover:underline">
                support@kovaipg.in
              </a>{" "}
              or submit a request via the{" "}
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
