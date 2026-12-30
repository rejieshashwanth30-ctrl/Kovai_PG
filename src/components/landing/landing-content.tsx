"use client";

import Image from "next/image";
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
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
      {/* Hero Section — Real Accommodation Discovery Environment */}
      <section className="relative border-b border-border bg-gradient-to-b from-surface/55 via-background to-background">
        {/* Ambient layered accommodation photography (desktop/laptop only — overflow isolated so search dropdown never clips) */}
        <div
          className="pointer-events-none absolute inset-0 z-0 hidden overflow-hidden lg:block"
          aria-hidden="true"
        >
          {/* Left primary: modern Indian PG bedroom */}
          <div
            className="hero-enter-media absolute left-[-96px] top-7 w-[240px] xl:left-[-12px] xl:w-[260px] 2xl:left-8 2xl:w-[305px]"
            style={{ animationDelay: "120ms" }}
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border/80 bg-muted shadow-[0_14px_40px_-20px_rgb(15_23_42/0.2)]">
              <div className="hero-drift-left relative h-full w-full">
                <Image
                  src="/hero/pg-room.webp"
                  alt=""
                  fill
                  sizes="(min-width: 1536px) 305px, (min-width: 1280px) 260px, 240px"
                  loading="eager"
                  className="object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-l from-background/85 via-background/20 to-transparent" />
              <div className="absolute bottom-3 left-3 hidden xl:flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/95 px-2.5 py-1 shadow-[var(--shadow-subtle)]">
                <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-primary">
                  PG
                </span>
                <span className="h-2.5 w-px bg-border-strong" />
                <span className="text-[11px] font-medium text-secondary-text">
                  Comfortable stays
                </span>
              </div>
            </div>
          </div>

          {/* Left secondary: 2-sharing room (xl+ only for calm asymmetric depth) */}
          <div
            className="hero-enter-media absolute bottom-7 left-10 hidden w-[178px] xl:block 2xl:left-24 2xl:w-[200px]"
            style={{ animationDelay: "300ms" }}
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border/80 bg-muted opacity-[0.94] shadow-[0_12px_30px_-18px_rgb(15_23_42/0.2)]">
              <div className="hero-drift-subtle relative h-full w-full">
                <Image
                  src="/hero/shared-room.webp"
                  alt=""
                  fill
                  sizes="(min-width: 1536px) 200px, 178px"
                  loading="lazy"
                  className="object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-l from-background/75 via-background/15 to-transparent" />
              <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-md border border-border/80 bg-background/95 px-2 py-0.5 shadow-[var(--shadow-subtle)]">
                <span className="text-[10px] font-semibold uppercase tracking-[0.05em] text-primary">
                  Shared Room
                </span>
              </div>
            </div>
          </div>

          {/* Right primary: Coimbatore student hostel exterior */}
          <div
            className="hero-enter-media absolute right-[-92px] top-1/2 w-[250px] -translate-y-1/2 xl:right-[-12px] xl:w-[270px] 2xl:right-8 2xl:w-[320px]"
            style={{ animationDelay: "220ms" }}
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border/80 bg-muted shadow-[0_16px_44px_-22px_rgb(15_23_42/0.22)]">
              <div className="hero-drift-right relative h-full w-full">
                <Image
                  src="/hero/hostel-exterior.webp"
                  alt=""
                  fill
                  sizes="(min-width: 1536px) 320px, (min-width: 1280px) 270px, 250px"
                  loading="eager"
                  className="object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/15 to-transparent" />
              <div className="absolute bottom-3 right-3 hidden xl:flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/95 px-2.5 py-1 shadow-[var(--shadow-subtle)]">
                <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-primary">
                  Hostel
                </span>
                <span className="h-2.5 w-px bg-border-strong" />
                <span className="text-[11px] font-medium text-secondary-text">
                  Near your college
                </span>
              </div>
            </div>
          </div>

          {/* Soft center radial fade guaranteeing crisp readability for headline & search */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_78%_at_50%_46%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.55)_56%,rgba(255,255,255,0)_100%)]" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-2xl space-y-5 sm:space-y-6 lg:space-y-7 text-center">
            <div
              className="hero-enter inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-secondary-text shadow-[var(--shadow-subtle)]"
              style={{ animationDelay: "220ms" }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
              Find. Compare. Stay. — Coimbatore
            </div>

            <div className="space-y-3 sm:space-y-4">
              <h1
                className="hero-enter text-balance text-[32px] font-semibold tracking-tight text-foreground leading-[1.12] sm:text-5xl sm:leading-[1.08] lg:text-[52px]"
                style={{ animationDelay: "340ms" }}
              >
                Find your perfect PG in Kovai.
              </h1>
              <p
                className="hero-enter mx-auto max-w-xl text-[15px] sm:text-lg leading-relaxed text-secondary-text"
                style={{ animationDelay: "500ms" }}
              >
                Discover PGs, hostels and shared rooms near your college, workplace or preferred area — with rent, facilities, availability and location all in one place.
              </p>
            </div>

            {/* Unified Search Module */}
            <div
              className="hero-enter mx-auto max-w-[680px] space-y-3.5 sm:space-y-4 pt-1 text-left"
              style={{ animationDelay: "660ms" }}
            >
              <LocationSearch
                label="Where do you want to stay?"
                placeholder="Search PGs, areas or colleges"
                submitLabel="Search"
                size="lg"
                onUseMyLocation={handleUseMyLocation}
              />

              {activeProperties.length > 0 && (
                <div
                  className="hero-enter flex items-center justify-center"
                  style={{ animationDelay: "780ms" }}
                >
                  <Link
                    href="/explore"
                    className="group inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                  >
                    <span>
                      Browse all {activeProperties.length}{" "}
                      {activeProperties.length === 1 ? "listing" : "listings"}
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              )}

              {/* Mobile & Tablet accommodation preview (keeps text sharp and search above the fold) */}
              <div
                className="hero-enter-media pt-1 lg:hidden"
                style={{ animationDelay: "360ms" }}
              >
                <div className="mx-auto grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative aspect-[16/9] max-h-[188px] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-[var(--shadow-subtle)] sm:aspect-[4/3] sm:max-h-none">
                    <Image
                      src="/hero/pg-room.webp"
                      alt="Clean modern PG room in Coimbatore with study desk, single bed, and natural daylight"
                      fill
                      sizes="(min-width: 640px) 280px, calc(100vw - 2rem)"
                      priority
                      className="object-cover"
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/35 via-slate-950/10 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-[var(--shadow-subtle)]">
                      <span className="text-primary">PG</span>
                      <span className="text-muted-foreground font-normal sm:hidden">
                        · Hostels · Shared Rooms
                      </span>
                      <span className="hidden text-muted-foreground font-normal sm:inline">
                        · Comfortable stays
                      </span>
                    </span>
                  </div>

                  <div className="relative hidden aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-muted shadow-[var(--shadow-subtle)] sm:block">
                    <Image
                      src="/hero/hostel-exterior.webp"
                      alt="Modern three-story student hostel building in a quiet Coimbatore neighbourhood"
                      fill
                      sizes="280px"
                      loading="lazy"
                      className="object-cover"
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/35 via-slate-950/10 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-[var(--shadow-subtle)]">
                      <span className="text-primary">Hostel</span>
                      <span className="text-muted-foreground font-normal">· Near your college</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Popular in Kovai quick chips */}
              <div className="pt-1.5 space-y-2.5 text-center">
                <p
                  className="hero-enter text-xs font-semibold tracking-tight text-foreground"
                  style={{ animationDelay: "840ms" }}
                >
                  Popular in Kovai
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {popularLocations.map((loc, idx) => (
                    <Link
                      key={loc.id}
                      href={`/explore?area=${encodeURIComponent(loc.name)}`}
                      style={{ animationDelay: `${880 + idx * 35}ms` }}
                      className="hero-enter inline-flex min-h-[36px] items-center rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground shadow-[var(--shadow-subtle)] transition-all duration-150 hover:-translate-y-px hover:border-primary/60 hover:bg-primary-subtle hover:text-primary active:translate-y-0"
                    >
                      {loc.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Kovai PG Exists */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                Why Kovai PG Exists
              </p>
              <h2 className="text-balance text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
                Finding a PG shouldn&apos;t be this difficult.
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-secondary-text">
                Students moving to Coimbatore end up chasing fragmented information across too many channels — wasting days calling places that are already full.
              </p>
            </div>

            <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-background p-5 sm:p-6 shadow-[var(--shadow-subtle)] space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  What students deal with today
                </p>
                <ul className="space-y-2.5 text-sm leading-snug text-secondary-text">
                  {PROBLEM_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-border-strong shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-primary-border bg-primary-subtle/40 p-5 sm:p-6 shadow-[var(--shadow-subtle)] flex flex-col space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                  This usually results in
                </p>
                <ul className="space-y-2.5 text-sm leading-snug text-foreground">
                  {CONSEQUENCE_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <AlertCircle className="h-4 w-4 mt-0.5 text-warning shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-auto border-t border-primary-border/80 pt-3.5 text-sm font-semibold text-primary">
                  Kovai PG brings it all together.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Verified PGs */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6 sm:mb-8">
          <div>
            <h2 className="text-balance text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
              Stays near Coimbatore campuses
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Listings with verified status indicators, transparent rent, and owner-updated bed counts.
            </p>
          </div>
          <Link
            href="/explore"
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline shrink-0"
          >
            <span>Explore all listings</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        {featured.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-12 sm:py-14 text-center space-y-2">
            <p className="text-base font-semibold text-foreground">No PGs available yet</p>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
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
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-xl mb-6 sm:mb-8">
            <h2 className="text-balance text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
              Find a PG near your college
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Select your campus to compare hostels and rooms sorted by distance from the gate.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-3.5 md:grid-cols-3 lg:grid-cols-4">
            {DEMO_COLLEGES.map((college) => {
              const within = activeProperties.filter((p) =>
                p.nearbyColleges.some((nc) => nc.collegeId === college.id && nc.distanceKm <= 3.5)
              ).length;
              return (
                <Link
                  key={college.id}
                  href={`/explore?college=${encodeURIComponent(college.id)}&sort=distance`}
                  className="group flex min-w-0 min-h-[152px] sm:min-h-[164px] flex-col rounded-xl border border-border bg-background p-3.5 sm:p-4 shadow-[var(--shadow-subtle)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-[var(--shadow-card-hover)] active:scale-[0.985] active:bg-surface/80"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                      <GraduationCap className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-muted-foreground transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-3 flex flex-1 flex-col min-w-0">
                    <h3 className="text-[15px] sm:text-base font-semibold leading-tight text-foreground truncate">
                      {college.shortName}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted-foreground">
                      {college.name}
                    </p>
                    <p className="mt-auto pt-2.5 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5 text-xs min-w-0">
                      <span className="font-medium text-secondary-text truncate">
                        {college.area}
                      </span>
                      <span className="hidden sm:inline text-muted-foreground" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={cn(
                          "truncate",
                          within > 0
                            ? "font-medium text-primary"
                            : "text-muted-foreground"
                        )}
                      >
                        {within > 0 ? `${within} nearby` : "Browse area"}
                      </span>
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Features Grid */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6 sm:mb-8">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
              Features
            </p>
            <h2 className="mt-1.5 text-balance text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
              Everything you need to find the right stay.
            </h2>
          </div>
          <Link
            href="/features"
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline shrink-0"
          >
            <span>View all features</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
          {PLATFORM_FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="flex min-w-0 h-full items-start gap-3.5 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-[var(--shadow-subtle)] transition-all duration-200 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <h3 className="text-[15px] font-semibold leading-snug text-foreground">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* About & Trust Section */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
              About Kovai PG
            </p>
            <h2 className="text-balance text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
              Built for students. Designed for better stays.
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-secondary-text">
              Kovai PG is a student-focused accommodation discovery platform built to make finding a PG in Coimbatore simpler, faster and more transparent. Help students spend less time searching and more time settling into the right place.
            </p>
            <div className="pt-1">
              <Link href="/about" className={buttonStyles("outline", "md")}>
                Read our story
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-border bg-background p-5 sm:p-7 shadow-[var(--shadow-subtle)] space-y-4">
            <h3 className="text-base font-semibold tracking-tight text-foreground">
              Why students can trust Kovai PG
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2 text-sm text-secondary-text">
              {TRUST_PRINCIPLES.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label} className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="leading-snug">{item.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Public For Owners Section (NOT in navbar — leads to owner login/onboarding) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="rounded-2xl border border-border bg-surface/60 p-6 sm:p-10 lg:p-12 shadow-[var(--shadow-subtle)]">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                For Property Owners
              </div>
              <h2 className="text-balance text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-foreground">
                Have a PG in Coimbatore?
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-secondary-text">
                Reach students who are actively looking for a place to stay.
              </p>
              <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-[13px] font-medium text-foreground pt-1">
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
                  <li key={benefit} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3">
              <Link href="/owner/login" className={buttonStyles("primary", "lg", "w-full justify-center")}>
                List Your PG
              </Link>
              <Link href="/owner/login" className={buttonStyles("outline", "lg", "w-full justify-center bg-background")}>
                Owner Login
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
