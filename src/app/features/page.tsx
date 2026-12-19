import type { Metadata } from "next";
import Link from "next/link";
import {
  MapPin,
  Map,
  FileText,
  Clock,
  GraduationCap,
  SlidersHorizontal,
  Heart,
  History,
  MessageCircle,
  BadgeCheck,
  Star,
  Flag,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Features",
  description: "Explore smart location search, college proximity, map discovery, availability freshness, and direct owner contact on Kovai PG.",
};

const FEATURE_BLOCKS = [
  {
    icon: MapPin,
    title: "Smart Location Search",
    desc: "Search by area, locality, college, landmark, or PG name. Location records are structured with latitude, longitude, address, pincode, and place IDs so results reflect real proximity.",
  },
  {
    icon: Map,
    title: "Map + List Experience",
    desc: "On desktop, browse property cards alongside an interactive Coimbatore map with price markers. On mobile, switch cleanly between List and Map views.",
  },
  {
    icon: FileText,
    title: "Clear Property Details",
    desc: "Inspect photos, monthly rent, deposits, room types, sharing, available beds, gender, facilities, house rules, and nearby colleges without hidden walls.",
  },
  {
    icon: Clock,
    title: "Availability & Stale Warnings",
    desc: "Every property shows Available, Limited, or Full alongside its last-updated timestamp. Listings not refreshed recently automatically warn students.",
  },
  {
    icon: GraduationCap,
    title: "College Proximity",
    desc: "Pick your campus (PSG Tech, CIT, KCT, GCT, SKCET, KMCH, NGP, and more) to see exact distances and sort by Nearest to my college.",
  },
  {
    icon: SlidersHorizontal,
    title: "Powerful Filters",
    desc: "Combine budget presets or custom ranges, accommodation type, sharing, gender, 10 facilities, distance radius, and Verified-only filters.",
  },
  {
    icon: Heart,
    title: "Save PG & Availability Alerts",
    desc: "Save your shortlist for side-by-side comparison. When a full PG you saved reopens beds, Kovai PG notifies you.",
  },
  {
    icon: History,
    title: "Recently Viewed",
    desc: "Quickly jump back to listings you opened earlier without losing track of rooms you liked.",
  },
  {
    icon: MessageCircle,
    title: "I'm Interested, WhatsApp & Call",
    desc: "No fake 'Book Now' flows. Send structured room enquiries, start pre-filled WhatsApp chats, or call owners directly while keeping public phone numbers masked.",
  },
  {
    icon: BadgeCheck,
    title: "Admin Verification",
    desc: "Properties go through Pending, Verified, Changes Required, or Rejected states. The Verified Property badge appears publicly only after review.",
  },
  {
    icon: Star,
    title: "Honest Reviews",
    desc: "Reviews are tied to real enquiries with no fake ratings. Properties without feedback clearly say 'No reviews yet'. Owners can reply without altering reviews.",
  },
  {
    icon: Flag,
    title: "Report Listing",
    desc: "Flag wrong rent, unavailable beds, misleading photos, or location errors directly to the Kovai PG admin report queue.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 mx-auto max-w-6xl w-full px-4 py-14 sm:px-6 space-y-12">
        <section className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Features</p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Everything you need to find the right stay.
          </h1>
          <p className="text-base leading-relaxed text-secondary-text">
            From location and rent to availability and owner contact, Kovai PG brings the important details into one clear experience.
          </p>
        </section>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_BLOCKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-border bg-card p-6 space-y-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-base font-semibold text-foreground">{item.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
              </div>
            );
          })}
        </section>

        <div className="flex justify-center pt-2">
          <Link href="/explore" className={buttonStyles("primary", "lg")}>
            Try Explore Search
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
