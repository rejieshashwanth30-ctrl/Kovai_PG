"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Search,
  Scale,
  PhoneCall,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Clock,
  Building2,
  LocateFixed,
  AlertCircle,
  Heart,
  Bell,
  IndianRupee,
  Flag,
  Star,
  Check,
} from "lucide-react";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { LocationSearch } from "@/components/search/location-search";
import { PropertyCard } from "@/components/property/property-card";
import { PropertyImage } from "@/components/ui/property-image";
import { buttonStyles } from "@/components/ui/button";

const PROBLEM_POINTS = [
  "Google searches with mixed outdated results",
  "Asking friends and relatives across hostels",
  "Scrolling WhatsApp groups and random social media posts",
  "Dealing with brokers and unclear monthly pricing",
  "Physically visiting multiple places just to check beds",
  "Calling several owners to confirm availability",
];

const CONSEQUENCE_POINTS = [
  "Outdated rent and availability",
  "Scattered photos and missing rules",
  "Hard to compare distance from college",
  "Wasted commute time and phone calls",
];

const PLATFORM_FEATURES = [
  { icon: Search, title: "Smart Search", desc: "Find PGs by area, college, landmark, and location." },
  { icon: IndianRupee, title: "Clear Pricing", desc: "See monthly rent, deposit, and sharing details upfront." },
  { icon: MapPin, title: "Location First", desc: "Know exactly where the property is and how far it is from campus." },
  { icon: Clock, title: "Availability", desc: "See whether rooms are available, limited, full, or outdated." },
  { icon: Scale, title: "Compare", desc: "Compare saved properties side by side on rent and distance." },
  { icon: PhoneCall, title: "Direct Contact", desc: "Connect directly with property owners via enquiry or WhatsApp." },
  { icon: BadgeCheck, title: "Verified Listings", desc: "Identify properties reviewed by the Kovai PG admin team." },
  { icon: Heart, title: "Save & Return", desc: "Save properties you want to revisit and compare later." },
  { icon: Bell, title: "Availability Alerts", desc: "Get notified when a full PG you saved opens up." },
];

const TRUST_PRINCIPLES = [
  { icon: Check, label: "Clear property information" },
  { icon: MapPin, label: "Location-aware discovery" },
  { icon: Clock, label: "Availability updates & timestamps" },
  { icon: PhoneCall, label: "Direct owner contact" },
  { icon: Flag, label: "Property reporting" },
  { icon: ShieldCheck, label: "Admin verification queue" },
  { icon: Star, label: "Student review system" },
  { icon: AlertCircle, label: "Listing freshness indicators" },
];

const POPULAR_CHIP_NAMES = [
  "Peelamedu",
  "Gandhipuram",
  "Saravanampatti",
  "Singanallur",
  "RS Puram",
  "Saibaba Colony",
  "Kalapatti",
  "Sitra",
];

export function LandingContent() {
  const router = useRouter();
  const { properties, locations, showToast } = useMarketplace();

  const activeProperties = properties.filter(
    (p) => p.listingStatus !== "paused" && p.listingStatus !== "draft" && p.listingStatus !== "suspended"
  );
  const featured = activeProperties
    .filter((p) => p.verificationStatus === "verified" && p.availability.status !== "full")
    .slice(0, 6);

  const popularLocations = locations.filter(
    (l) => l.active && POPULAR_CHIP_NAMES.includes(l.name)
  );

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      router.push("/explore?sort=distance");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        showToast({
          title: "Location detected",
          description: "Showing PGs sorted by distance in Coimbatore.",
          variant: "success",
        });
        router.push("/explore?distance=5&sort=distance");
      },
      () => {
        showToast({
          title: "Location permission declined",
          description: "Pick a Coimbatore area or college below instead.",
          variant: "warning",
        });
        router.push("/explore");
      }
    );
  }

  return (
    <>
      {/* Hero Section */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy & Search */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-secondary-text">
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                Find. Compare. Stay. — Coimbatore
              </div>

              <div className="space-y-4">
                <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[52px] leading-[1.08]">
                  Find your perfect PG in Kovai.
                </h1>
                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-secondary-text">
                  Discover PGs, hostels and shared rooms near your college, workplace or preferred area — with rent, facilities, availability and location all in one place.
                </p>
              </div>

              {/* Search box + Use my location */}
              <div className="max-w-xl space-y-3 pt-1">
                <LocationSearch
                  label="Where do you want to stay?"
                  placeholder="Search area, college or locality"
                  submitLabel="Search PGs"
                  size="lg"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    Use my location
                  </button>
                  {activeProperties.length > 0 && (
                    <Link href="/explore" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                      Browse all {activeProperties.length} {activeProperties.length === 1 ? "listing" : "listings"} →
                    </Link>
                  )}
                </div>

                {/* Popular in Kovai quick chips */}
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-foreground">Popular in Kovai</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {popularLocations.map((loc) => (
                      <Link
                        key={loc.id}
                        href={`/explore?area=${encodeURIComponent(loc.name)}`}
                        className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground hover:border-primary hover:bg-primary-subtle hover:text-primary transition-colors"
                      >
                        {loc.name}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Architectural Visual */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-border bg-muted shadow-[var(--shadow-card-hover)]">
                <div className="aspect-[4/3] lg:aspect-[16/13]">
                  <PropertyImage
                    src="/images/hero-residence.jpg"
                    alt="Modern student residence building in Coimbatore in morning daylight"
                    loading="eager"
                  />
                </div>
                <div className="flex items-center justify-between border-t border-border bg-background px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 text-foreground font-medium">
                    <BadgeCheck className="h-4 w-4 text-success" aria-hidden="true" />
                    Direct owner listings · No brokerage
                  </div>
                  <Link href="/explore" className="font-semibold text-primary hover:underline">
                    Explore
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Kovai PG Exists */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Why Kovai PG Exists
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Finding a PG shouldn&apos;t be this difficult.
              </h2>
              <p className="text-sm leading-relaxed text-secondary-text">
                Students moving to Coimbatore end up chasing fragmented information across too many channels — wasting days calling places that are already full.
              </p>
            </div>

            <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-background p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  What students deal with today
                </p>
                <ul className="space-y-2 text-sm text-secondary-text">
                  {PROBLEM_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-border-strong shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-primary-border bg-primary-subtle/40 p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  This usually results in
                </p>
                <ul className="space-y-2 text-sm text-foreground">
                  {CONSEQUENCE_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 mt-0.5 text-warning shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="border-t border-primary-border pt-3 text-sm font-semibold text-primary">
                  Kovai PG brings it all together.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Verified PGs */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-8">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Stays near Coimbatore campuses
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Listings with verified status indicators, transparent rent, and owner-updated bed counts.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline shrink-0"
          >
            Explore all listings
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {featured.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center space-y-2">
            <p className="text-base font-semibold text-foreground">No PGs available yet</p>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              We&apos;re bringing real PGs, hostels and shared rooms across Coimbatore to Kovai PG. Please check back soon.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </section>

      {/* Browse by College */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-xl mb-8">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Find a PG near your college
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select your campus to compare hostels and rooms sorted by distance from the gate.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_COLLEGES.map((college) => {
              const within = activeProperties.filter((p) =>
                p.nearbyColleges.some((nc) => nc.collegeId === college.id && nc.distanceKm <= 3.5)
              ).length;
              return (
                <Link
                  key={college.id}
                  href={`/explore?college=${encodeURIComponent(college.id)}&sort=distance`}
                  className="group flex flex-col justify-between rounded-xl border border-border bg-background p-4 hover:border-primary hover:shadow-[var(--shadow-subtle)] transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                      <GraduationCap className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="mt-3.5">
                    <h3 className="text-sm font-semibold text-foreground">{college.shortName}</h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {college.name}
                    </p>
                    <p className="mt-2 text-xs font-medium text-secondary-text">
                      {college.area} · {within > 0 ? `${within} nearby` : "Browse area"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Features Grid */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-8">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Features</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              Everything you need to find the right stay.
            </h2>
          </div>
          <Link href="/features" className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0">
            View all features <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-xl border border-border bg-card p-5 space-y-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold text-foreground">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* About & Trust Section */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">About Kovai PG</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              Built for students. Designed for better stays.
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-secondary-text">
              Kovai PG is a student-focused accommodation discovery platform built to make finding a PG in Coimbatore simpler, faster and more transparent. Help students spend less time searching and more time settling into the right place.
            </p>
            <div className="pt-1">
              <Link href="/about" className={buttonStyles("outline", "md")}>
                Read our story
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-border bg-background p-6 space-y-4">
            <h3 className="text-base font-semibold text-foreground">
              Why students can trust Kovai PG
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2 text-sm text-secondary-text">
              {TRUST_PRINCIPLES.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label} className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Public For Owners Section (NOT in navbar — leads to owner login/onboarding) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-border bg-background p-8 sm:p-10 lg:p-12">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                For Property Owners
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Have a PG in Coimbatore?
              </h2>
              <p className="text-sm sm:text-base text-secondary-text">
                Reach students who are actively looking for a place to stay.
              </p>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs font-medium text-foreground pt-1">
                {[
                  "List your property",
                  "Add photos",
                  "Update availability",
                  "Receive enquiries",
                  "Track views & saves",
                  "See contact activity",
                  "Manage multiple properties",
                  "Build trust through verification",
                ].map((benefit) => (
                  <li key={benefit} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-success shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3">
              <Link href="/owner/login" className={buttonStyles("primary", "lg", "w-full justify-center")}>
                List Your PG
              </Link>
              <Link href="/owner/login" className={buttonStyles("outline", "md", "w-full justify-center")}>
                Owner Login
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
