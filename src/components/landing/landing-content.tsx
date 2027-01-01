"use client";

import { useState } from "react";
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
  BedDouble,
  DoorOpen,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { LocationSearch } from "@/components/search/location-search";
import { PropertyCard } from "@/components/property/property-card";
import { PropertyImage } from "@/components/ui/property-image";
import { buttonStyles } from "@/components/ui/button";
import { getPrimaryImage } from "@/lib/property-utils";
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

const HERO_SLIDES = [
  {
    id: "pgs",
    title: "Find your stay in Kovai",
    subtitle: "PGs · Rooms · Hostels across Coimbatore",
    ctaLabel: "Explore PGs",
    href: "/explore?q=PG",
    image: "/hero/pg-room.webp",
    alt: "Clean modern PG room in Coimbatore with study desk, single bed, and natural daylight",
  },
  {
    id: "rooms",
    title: "Private & shared rooms",
    subtitle: "Compare rent, sharing options, and availability",
    ctaLabel: "Browse Rooms",
    href: "/explore?q=Room",
    image: "/hero/shared-room.webp",
    alt: "Bright two-sharing student room in Coimbatore with wooden beds, wardrobe, and natural light",
  },
  {
    id: "hostels",
    title: "Hostels near your college",
    subtitle: "Direct owner contact · No brokerage",
    ctaLabel: "Explore Hostels",
    href: "/explore?q=Hostel",
    image: "/hero/hostel-exterior.webp",
    alt: "Modern three-story student hostel building in a quiet Coimbatore neighbourhood",
  },
] as const;

const STAY_CATEGORIES = [
  {
    id: "pgs",
    title: "PGs",
    desc: "Comfortable stays",
    href: "/explore?q=PG",
    icon: BedDouble,
    iconClass: "bg-primary-subtle text-primary",
  },
  {
    id: "rooms",
    title: "Rooms",
    desc: "Private & shared",
    href: "/explore?q=Room",
    icon: DoorOpen,
    iconClass: "bg-amber-50 text-amber-700",
  },
  {
    id: "hostels",
    title: "Hostels",
    desc: "Near campuses",
    href: "/explore?q=Hostel",
    icon: Building2,
    iconClass: "bg-success-subtle text-success",
  },
] as const;

export function LandingContent() {
  const router = useRouter();
  const { properties, locations, showToast } = useMarketplace();
  const [activeSlide, setActiveSlide] = useState(0);

  const activeProperties = properties.filter(
    (p) => p.listingStatus !== "paused" && p.listingStatus !== "draft" && p.listingStatus !== "suspended"
  );
  const verifiedProperties = activeProperties.filter(
    (p) => p.verificationStatus === "verified"
  );
  const featured = verifiedProperties
    .filter((p) => p.availability.status !== "full")
    .slice(0, 6);

  const popularLocations = locations.filter(
    (l) => l.active && POPULAR_CHIP_NAMES.includes(l.name)
  );

  // Only show a location card photo if a real verified listing in that locality has an image
  const realImageByArea = new Map<string, { url: string; alt: string }>();
  for (const prop of verifiedProperties) {
    const areaKey = prop.location.area.toLowerCase();
    if (realImageByArea.has(areaKey)) continue;
    const primary = getPrimaryImage(prop);
    if (primary?.url) {
      realImageByArea.set(areaKey, { url: primary.url, alt: `${prop.location.area} stay` });
    }
  }

  function prevSlide() {
    setActiveSlide((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1));
  }

  function nextSlide() {
    setActiveSlide((prev) => (prev === HERO_SLIDES.length - 1 ? 0 : prev + 1));
  }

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
      {/* Mobile-First Accommodation Discovery Home */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl lg:max-w-[1140px] space-y-5 px-4 pb-8 pt-4 sm:space-y-6 sm:px-6 sm:pb-12 sm:pt-6 lg:space-y-6 lg:px-8 lg:pb-12 lg:pt-6">
          {/* Compact heading + Search immediately accessible (desktop: balanced side-by-side row) */}
          <div className="relative z-20 space-y-3 sm:space-y-4 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:space-y-0">
            <div className="hero-enter flex items-baseline justify-between gap-3 lg:max-w-[390px] lg:shrink-0 lg:flex-col lg:items-start lg:gap-0">
              <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-[28px] xl:text-[32px] lg:leading-[1.15]">
                  Find your perfect PG in Kovai.
                </h1>
                <p className="mt-0.5 hidden text-sm text-secondary-text sm:block lg:mt-1.5">
                  Discover PGs, hostels and shared rooms across Coimbatore.
                </p>
              </div>
              <Link
                href="/explore"
                className="group hidden shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline sm:inline-flex lg:mt-2.5"
              >
                <span>
                  {activeProperties.length > 0
                    ? `Browse all ${activeProperties.length} ${activeProperties.length === 1 ? "listing" : "listings"}`
                    : "Explore all"}
                </span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="hero-enter max-w-3xl lg:flex-1 lg:max-w-[620px]" style={{ animationDelay: "60ms" }}>
              <LocationSearch
                label="Where do you want to stay?"
                placeholder="Search PGs, areas or colleges"
                submitLabel="Search"
                size="lg"
                onUseMyLocation={handleUseMyLocation}
              />
            </div>
          </div>

          {/* Featured Accommodation Hero — native snap carousel on mobile, controlled slider on desktop */}
          <div
            className="hero-enter-media relative z-10"
            style={{ animationDelay: "120ms" }}
          >
            {/* Mobile / Tablet: swipeable rounded image-led card strip with subtle peek */}
            <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0 lg:hidden">
              {HERO_SLIDES.map((slide, idx) => (
                <Link
                  key={slide.id}
                  href={slide.href}
                  className="group relative aspect-[16/10] max-h-[228px] w-[88%] shrink-0 snap-start overflow-hidden rounded-[20px] border border-border/80 bg-muted shadow-[var(--shadow-subtle)] sm:max-h-[260px] sm:w-[76%]"
                >
                  <Image
                    src={slide.image}
                    alt={slide.alt}
                    fill
                    sizes="(min-width: 640px) 76vw, 88vw"
                    priority={idx === 0}
                    loading={idx === 0 ? "eager" : "lazy"}
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-950/40 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-0 flex flex-col justify-end p-5 text-white">
                    <h2 className="text-xl font-semibold tracking-tight leading-tight sm:text-2xl">
                      {slide.title}
                    </h2>
                    <p className="mt-1 max-w-[26ch] text-xs font-medium text-white/90 sm:text-sm">
                      {slide.subtitle}
                    </p>
                    <span className="mt-3.5 inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 shadow-sm">
                      {slide.ctaLabel}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Desktop: clean full-width image-led hero carousel with prev/next + dots */}
            <div className="relative hidden overflow-hidden rounded-[22px] border border-border bg-muted shadow-[var(--shadow-subtle)] lg:block">
              <div
                className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
                style={{ transform: `translateX(-${activeSlide * 100}%)` }}
              >
                {HERO_SLIDES.map((slide, idx) => (
                  <div
                    key={slide.id}
                    aria-hidden={idx !== activeSlide}
                    className="relative aspect-[24/9] max-h-[340px] w-full shrink-0"
                  >
                    <Image
                      src={slide.image}
                      alt={slide.alt}
                      fill
                      sizes="(min-width: 1140px) 1076px, 95vw"
                      priority={idx === 0}
                      loading={idx === 0 ? "eager" : "lazy"}
                      className="object-cover"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-950/38 to-slate-950/5"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-0 flex flex-col justify-center px-16 xl:px-20 text-white">
                      <p className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur-[2px]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                        Find. Compare. Stay. — Coimbatore
                      </p>
                      <h2 className="mt-3 max-w-lg text-3xl font-semibold tracking-tight leading-[1.12] xl:text-[34px]">
                        {slide.title}
                      </h2>
                      <p className="mt-2 max-w-md text-sm text-white/90 xl:text-base">
                        {slide.subtitle}
                      </p>
                      <div className="mt-5">
                        <Link
                          href={slide.href}
                          tabIndex={idx === activeSlide ? 0 : -1}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-slate-900 shadow-sm transition-colors hover:bg-surface"
                        >
                          {slide.ctaLabel}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous featured slide"
                className="absolute left-3.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-slate-950/45 text-white backdrop-blur-[2px] transition-colors hover:bg-slate-950/70 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next featured slide"
                className="absolute right-3.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-slate-950/45 text-white backdrop-blur-[2px] transition-colors hover:bg-slate-950/70 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Show ${slide.ctaLabel}`}
                    aria-current={idx === activeSlide ? "true" : undefined}
                    className={cn(
                      "h-2 rounded-full transition-all cursor-pointer",
                      idx === activeSlide ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/80"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Accommodation Categories */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Explore stays
              </h2>
              <Link
                href="/explore"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline sm:hidden"
              >
                Browse all
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0">
              {STAY_CATEGORIES.map((cat, idx) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.id}
                    href={cat.href}
                    style={{ animationDelay: `${160 + idx * 45}ms` }}
                    className="hero-enter group flex min-h-[112px] w-[142px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-subtle)] transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-card-hover)] active:scale-[0.98] sm:w-auto sm:flex-row sm:items-center sm:justify-start sm:gap-4 sm:min-h-[88px]"
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        cat.iconClass
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold leading-tight text-foreground">
                        {cat.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {cat.desc}
                      </p>
                    </div>
                    <ChevronRight
                      className="ml-auto hidden h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary sm:block"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Popular Locations in Kovai (real data only — photos strictly from verified listings) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Popular in Kovai
              </h2>
              <Link
                href="/explore#locations"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
              >
                See all
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {popularLocations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-strong bg-surface px-5 py-8 text-center">
                <p className="text-sm font-medium text-foreground">No locations available yet.</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Coimbatore localities will appear here as listings go live.
                </p>
              </div>
            ) : (
              <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0">
                {popularLocations.map((loc) => {
                  const realPhoto = realImageByArea.get(loc.name.toLowerCase());
                  if (realPhoto) {
                    return (
                      <Link
                        key={loc.id}
                        href={`/explore?area=${encodeURIComponent(loc.name)}`}
                        className="group relative aspect-[4/3] w-[166px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-muted shadow-[var(--shadow-subtle)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] sm:w-[192px] md:w-auto"
                      >
                        <PropertyImage
                          src={realPhoto.url}
                          alt={realPhoto.alt}
                          sizes="(min-width: 768px) 25vw, 192px"
                          className="transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent"
                          aria-hidden="true"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                          <p className="truncate text-sm font-semibold leading-tight">
                            {loc.name}
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-white/90">
                            Explore stays
                            <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                          </p>
                        </div>
                      </Link>
                    );
                  }

                  return (
                    <Link
                      key={loc.id}
                      href={`/explore?area=${encodeURIComponent(loc.name)}`}
                      className="group flex aspect-[4/3] w-[166px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-border bg-surface/80 p-3.5 shadow-[var(--shadow-subtle)] transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-background hover:shadow-[var(--shadow-card-hover)] sm:w-[192px] md:w-auto md:p-4"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background text-primary">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold leading-tight text-foreground">
                          {loc.name}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                          Explore stays
                          <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Why Kovai PG Exists */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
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

      {/* Featured Verified PGs (desktop/tablet only — mobile stays focused on discovery) */}
      <section className="hidden md:block mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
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
      <section className="border-b border-border md:border-t bg-surface">
        <div className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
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
      <section className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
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
        <div className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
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
      <section className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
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
