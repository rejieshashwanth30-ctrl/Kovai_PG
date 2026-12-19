import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-14 sm:px-6 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Privacy Policy</h1>
        <p className="text-xs text-muted-foreground">Last updated: December 2026</p>
        <div className="space-y-4 text-sm leading-relaxed text-secondary-text">
          <p>
            We collect only the information needed to help students discover accommodations and contact property owners, such as name, email, college preference, and enquiry details.
          </p>
          <p>
            Owner phone numbers are masked on public listing pages to prevent unsolicited scraping. Private student contact information is never shared publicly.
          </p>
          <p>
            In this UI preview build, saved properties, enquiries, and demo sessions are stored strictly in your browser&apos;s local storage until the production Neon PostgreSQL and Supabase Auth backend is attached.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
