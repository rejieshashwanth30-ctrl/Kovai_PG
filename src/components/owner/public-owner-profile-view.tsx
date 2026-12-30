"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Building2,
  Clock,
  LayoutDashboard,
  MapPin,
  Pencil,
  Plus,
  Calendar,
} from "lucide-react";
import type { Property } from "@/types/domain";
import { PropertyCard } from "@/components/property/property-card";
import { PropertyCardSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";

interface PublicOwnerProfilePayload {
  id: string;
  name: string;
  bio: string | null;
  area: string | null;
  memberSince: string;
  verified: boolean;
  responseTimeLabel: string;
  responseRatePercent: number;
  listingCount: number;
  properties: Property[];
}

export function PublicOwnerProfileView({ ownerId }: { ownerId: string }) {
  const { session } = useMarketplace();
  const [profile, setProfile] = useState<PublicOwnerProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const isOwnProfile = Boolean(
    session.isAuthenticated &&
      session.role === "owner" &&
      session.userId === ownerId
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/owners/${encodeURIComponent(ownerId)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 404) {
          setNotFound(true);
          setProfile(null);
          return;
        }
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = (await res.json()) as PublicOwnerProfilePayload;
        setProfile(data);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ownerId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 flex items-center gap-5">
          <div className="h-16 w-16 rounded-full skeleton-shimmer shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-48 rounded skeleton-shimmer" />
            <div className="h-4 w-72 max-w-full rounded skeleton-shimmer" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="Owner profile not found"
          description="This property owner profile is unavailable or no longer active."
          actionLabel="Explore PGs"
          actionHref="/explore"
        />
      </div>
    );
  }

  const initials = profile.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "O";

  const memberYear = profile.memberSince ? new Date(profile.memberSince).getFullYear() : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Public Owner Header */}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-[var(--shadow-subtle)]">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-primary-border bg-primary-subtle text-xl font-semibold text-primary">
              {initials}
            </div>
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  {profile.name}
                </h1>
                {profile.verified && (
                  <Badge variant="success" className="gap-1">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified Owner
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-secondary-text">
                {profile.area && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    {profile.area}, Coimbatore
                  </span>
                )}
                {memberYear && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Member since {memberYear}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                  {profile.responseTimeLabel}
                </span>
              </div>

              {profile.bio && (
                <p className="max-w-2xl pt-1 text-sm leading-relaxed text-secondary-text">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>

          {/* Owner-only controls rendered strictly when viewing own profile */}
          {isOwnProfile && (
            <div className="flex flex-wrap gap-2 shrink-0 sm:justify-end">
              <Link
                href="/owner/dashboard"
                className={buttonStyles("primary", "md", "gap-1.5")}
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Owner Dashboard
              </Link>
              <Link
                href="/owner/properties/new"
                className={buttonStyles("outline", "md", "gap-1.5")}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Listing
              </Link>
              <Link
                href="/owner/profile"
                className={buttonStyles("outline", "md", "gap-1.5")}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit Profile
              </Link>
            </div>
          )}
        </div>

        {/* Overview strip */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-border pt-5">
          <div className="rounded-xl border border-border bg-surface/60 px-4 py-3">
            <p className="text-[11px] font-medium text-muted-foreground">Active Listings</p>
            <p className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
              {profile.listingCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface/60 px-4 py-3">
            <p className="text-[11px] font-medium text-muted-foreground">Response Rate</p>
            <p className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
              {profile.responseRatePercent}%
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface/60 px-4 py-3 col-span-2 sm:col-span-1">
            <p className="text-[11px] font-medium text-muted-foreground">Status</p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">
              {profile.verified ? "Verified Host" : "Standard Host"}
            </p>
          </div>
        </div>
      </section>

      {/* Owner's Listings */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            {isOwnProfile ? "My Listings" : `Listings by ${profile.name}`}
          </h2>
          <span className="text-xs font-medium text-muted-foreground">
            {profile.listingCount} {profile.listingCount === 1 ? "property" : "properties"}
          </span>
        </div>

        {profile.properties.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No active listings yet"
            description={
              isOwnProfile
                ? "Publish your first PG, hostel, or shared room to appear in the Kovai PG marketplace."
                : "This owner doesn't have any active listings right now."
            }
            actionLabel={isOwnProfile ? "Add Your First Listing" : "Explore All PGs"}
            actionHref={isOwnProfile ? "/owner/properties/new" : "/explore"}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {profile.properties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
