import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Help & FAQs",
  description: "Common questions for students and PG owners using Kovai PG.",
};

const FAQS = [
  {
    q: "Do I pay booking fees or brokerage on Kovai PG?",
    a: "No. Kovai PG connects students directly with property owners via enquiry forms and WhatsApp. We do not process online booking deposits or charge brokerage.",
  },
  {
    q: "What does the Verified Property badge mean?",
    a: "A Verified badge is shown only after the Kovai PG admin team checks the property address, owner identity, and submitted room photographs.",
  },
  {
    q: "Why do some listings show 'Availability may be outdated'?",
    a: "PG availability changes quickly. If an owner hasn't updated their bed count in over 14 days, we show a clear warning so you confirm before visiting.",
  },
  {
    q: "Why are owner phone numbers hidden on property cards?",
    a: "To protect property owners from spam and scraping, phone numbers stay masked. Use Contact Owner to open a pre-filled WhatsApp message or click I'm Interested to send a structured enquiry.",
  },
  {
    q: "How do I list my PG or hostel on Kovai PG?",
    a: "Click List Your PG from the header, complete the 6-step form with rooms, pricing, facilities, and photos, and publish. Your listing enters our verification queue right away.",
  },
];

export default function HelpPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 py-14 sm:px-6 space-y-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Help Center</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            Frequently Asked Questions
          </h1>
        </div>

        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {FAQS.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                <span>{item.q}</span>
                <span className="text-muted-foreground group-open:rotate-45 transition-transform text-lg leading-none">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-secondary-text">{item.a}</p>
            </details>
          ))}
        </div>

        <section id="owners" className="scroll-mt-20 rounded-xl border border-border bg-surface p-6 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Owner Help</h2>
          <p className="text-sm text-secondary-text">
            Property owners can sign in via Owner Login, submit new properties for admin verification, update bed counts with one click, and view property-level views, saves, and enquiries.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/owner/login" className={buttonStyles("primary", "sm")}>
              Owner Login
            </Link>
            <Link href="/contact" className={buttonStyles("outline", "sm")}>
              Contact Support
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
