import type { Metadata } from "next";
import Link from "next/link";
import {
  Search,
  Scale,
  Image as ImageIcon,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "How It Works",
  description: "Understand how students discover, compare, and contact PG owners directly on Kovai PG.",
};

const STUDENT_STEPS = [
  {
    step: "1",
    title: "Search",
    desc: "Search by area, college or locality across Coimbatore.",
    icon: Search,
  },
  {
    step: "2",
    title: "Compare",
    desc: "Compare rent, facilities, sharing type, gender preference, and distance.",
    icon: Scale,
  },
  {
    step: "3",
    title: "Check",
    desc: "View photos, room options, last-updated availability, and property rules.",
    icon: ImageIcon,
  },
  {
    step: "4",
    title: "Connect",
    desc: "Send an enquiry with 'I'm Interested' or contact the owner directly via WhatsApp.",
    icon: MessageSquare,
  },
  {
    step: "5",
    title: "Visit & Decide",
    desc: "Visit the property in person, verify terms, and make your decision.",
    icon: CheckCircle2,
  },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-5xl w-full px-4 py-14 sm:px-6 space-y-14">
        <section className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">How It Works</p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            From search to settling in — without guesswork.
          </h1>
          <p className="text-base text-secondary-text leading-relaxed">
            Kovai PG is a discovery and connection platform built for Coimbatore students. Here is how the flow works from your first search to visiting a property.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STUDENT_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="rounded-xl border border-border bg-card p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">Step {item.step}</span>
                </div>
                <h2 className="text-lg font-semibold text-foreground">{item.title}</h2>
                <p className="text-sm leading-relaxed text-secondary-text">{item.desc}</p>
              </div>
            );
          })}
        </section>

        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-5 text-sm text-secondary-text">
          <AlertCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong className="text-foreground">Important:</strong> Kovai PG is not a broker and does not guarantee a room, price, or online reservation unless a dedicated booking system is introduced later. Always inspect a property before paying a deposit.
          </p>
        </div>

        <section className="rounded-2xl border border-border bg-card p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Ready to compare PGs?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Start exploring listings by college or area.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/explore" className={buttonStyles("primary", "md")}>Explore PGs</Link>
            <Link href="/owner/login" className={buttonStyles("outline", "md")}>List Your PG</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
