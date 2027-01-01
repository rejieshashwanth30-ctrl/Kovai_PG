"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Building2,
  Eye,
  Heart,
  MessageSquare,
  BedDouble,
  Plus,
  ArrowRight,
  BadgeCheck,
  Clock,
  BarChart3,
  QrCode,
  ShieldCheck,
  CalendarClock,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/owner-shell";
import { QrStandeeModal } from "@/components/owner/qr-standee-modal";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { formatRelativeTime, isAvailabilityStale } from "@/lib/utils";
import { formatBadgeCount } from "@/lib/notifications";
import {
  computeListingHealth,
  computePropertyEngagement,
  getGreetingByTime,
} from "@/lib/listing-health";
import { getVerificationMeta } from "@/lib/property-utils";
import { hasSafetyInfo, hasShortStayInfo } from "@/lib/property-features";
import { isPropertyQrEligible } from "@/lib/qr-standee";

export function OwnerDashboardView() {
  const { properties, currentOwner, enquiries, unreadEnquiryCount } = useMarketplace();
  const { t } = useLanguage();
  const [qrPropertyId, setQrPropertyId] = useState<string | null>(null);
  const owner = currentOwner;
  const myProperties = properties.filter((p) => p.ownerId === owner.id);
  const myEnquiries = enquiries.filter((e) => e.ownerId === owner.id);

  const totalViews = myProperties.reduce((s, p) => s + p.viewsCount, 0);
  const totalSaves = myProperties.reduce((s, p) => s + computePropertyEngagement(p).saves, 0);
  const totalBedsOpen = myProperties.reduce((s, p) => s + p.availability.availableBeds, 0);
  const staleProperties = myProperties.filter((p) => isAvailabilityStale(p.availability.lastUpdatedAt));

  const firstName = owner.name?.trim() ? owner.name.trim().split(" ")[0] : "Owner";

  return (
    <OwnerShell>
      <div className="space-y-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {getGreetingByTime()}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Here&apos;s how your properties are performing.
            </p>
          </div>
          <Link href="/owner/properties/new" className={buttonStyles("primary", "md", "shrink-0")}>
            <Plus className="h-4 w-4" />
            Add Property
          </Link>
        </header>

        {/* 5 Key Metrics — 2x2 compact mobile grid */}
        <section className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-5">
          <StatCard label="Total Properties" value={myProperties.length} icon={<Building2 className="h-4 w-4" />} tone="primary" />
          <StatCard label="Total Views" value={totalViews.toLocaleString("en-IN")} icon={<Eye className="h-4 w-4" />} />
          <StatCard label="Total Saves" value={totalSaves.toLocaleString("en-IN")} icon={<Heart className="h-4 w-4" />} />
          <StatCard
            label="Total Enquiries"
            value={myEnquiries.length}
            subtext={
              unreadEnquiryCount > 0
                ? `${formatBadgeCount(unreadEnquiryCount)} unread`
                : undefined
            }
            icon={<MessageSquare className="h-4 w-4" />}
          />
          <StatCard label="Available Beds" value={totalBedsOpen} icon={<BedDouble className="h-4 w-4" />} tone="success" />
        </section>

        {/* Stale availability alert */}
        {staleProperties.length > 0 && (
          <div className="flex flex-col gap-3 rounded-xl border border-warning-border bg-warning-subtle px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Clock className="h-4 w-4 mt-0.5 text-warning shrink-0" />
              <div className="text-sm">
                <p className="font-semibold text-foreground">Update your availability</p>
                <p className="text-xs text-secondary-text">
                  {staleProperties.length} {staleProperties.length === 1 ? "listing has" : "listings have"} not been refreshed in over 14 days.
                </p>
              </div>
            </div>
            <Link href="/owner/availability" className={buttonStyles("outline", "sm", "bg-background shrink-0")}>
              Update now
            </Link>
          </div>
        )}

        {/* Listing Health + Properties */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Your Properties &amp; Listing Health</h2>
            <Link href="/owner/properties" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
              Manage all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {myProperties.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center space-y-2">
              <p className="text-sm font-semibold text-foreground">No properties listed yet</p>
              <p className="text-xs text-muted-foreground">Add your first PG, hostel, or room to start receiving student enquiries.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
            {myProperties.map((p) => {
              const health = computeListingHealth(p);
              const eng = computePropertyEngagement(p);
              const ver = getVerificationMeta(p.verificationStatus);
              return (
                <article key={p.id} className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/owner/properties/${p.id}`} className="text-base font-semibold text-foreground hover:text-primary truncate">
                          {p.name}
                        </Link>
                        <Badge variant={ver.variant} className="gap-1">
                          {p.verificationStatus === "verified" && <BadgeCheck className="h-3 w-3" aria-hidden="true" />}
                          {ver.label}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {p.location.area} · {p.availability.availableBeds} beds open · Updated{" "}
                        {formatRelativeTime(p.availability.lastUpdatedAt)}
                      </p>
                    </div>
                    <Badge variant={health.score >= 85 ? "success" : health.score >= 60 ? "warning" : "danger"}>
                      {health.score}%
                    </Badge>
                  </div>

                  {/* Compact engagement strip */}
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface border border-border p-3 text-center">
                    <div>
                      <p className="text-sm font-semibold tabular-nums">{eng.views.toLocaleString("en-IN")}</p>
                      <p className="text-[11px] text-muted-foreground">Views</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold tabular-nums">{eng.saves}</p>
                      <p className="text-[11px] text-muted-foreground">Saves</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold tabular-nums">{eng.enquiries}</p>
                      <p className="text-[11px] text-muted-foreground">Enquiries</p>
                    </div>
                  </div>

                  {/* Listing Health Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">Listing Health — {health.score}%</span>
                      <span className="text-muted-foreground">{health.label}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${health.score}%` }}
                      />
                    </div>
                    {health.missing.length > 0 && (
                      <p className="text-[11px] text-muted-foreground pt-0.5">
                        Missing: {health.missing.map((m) => m.text).slice(0, 2).join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link href={`/owner/properties/${p.id}`} className={buttonStyles("outline", "sm")}>
                      <BarChart3 className="h-3.5 w-3.5" /> Property Analytics
                    </Link>
                    <Link href={`/owner/properties/${p.id}/edit`} className={buttonStyles("secondary", "sm")}>
                      Improve Listing
                    </Link>
                    {!hasShortStayInfo(p) && (
                      <Link href={`/owner/properties/${p.id}/edit`} className={buttonStyles("outline", "sm")}>
                        <CalendarClock className="h-3.5 w-3.5" /> {t("shortStay.addAction")}
                      </Link>
                    )}
                    {!hasSafetyInfo(p) && (
                      <Link href={`/owner/properties/${p.id}/edit`} className={buttonStyles("outline", "sm")}>
                        <ShieldCheck className="h-3.5 w-3.5" /> {t("safety.addAction")}
                      </Link>
                    )}
                    {isPropertyQrEligible(p) && (
                      <Button variant="outline" size="sm" onClick={() => setQrPropertyId(p.id)}>
                        <QrCode className="h-3.5 w-3.5" /> {t("qr.createAction")}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </section>

        {/* Recent Enquiries */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Recent Enquiries</h2>
            <Link href="/owner/enquiries" className="text-xs font-semibold text-primary hover:underline">
              Open inbox
            </Link>
          </div>
          {myEnquiries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-8 text-center">
              <p className="text-sm font-semibold text-foreground">No enquiries yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Student enquiries will appear here once your properties go live.</p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)] overflow-hidden">
              {myEnquiries.slice(0, 4).map((enq) => (
                <div key={enq.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {enq.studentName}{" "}
                      <span className="font-normal text-muted-foreground">· {enq.roomTypeLabel}</span>
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {enq.message?.trim() ? `${enq.propertyName} — “${enq.message}”` : enq.propertyName}
                    </p>
                  </div>
                  <Badge
                    variant={enq.status === "sent" ? "warning" : enq.status === "contacted" ? "success" : "neutral"}
                    className="capitalize self-start sm:self-center"
                  >
                    {enq.status === "sent" ? "New" : enq.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <QrStandeeModal
        open={Boolean(qrPropertyId)}
        propertyId={qrPropertyId}
        onClose={() => setQrPropertyId(null)}
      />
    </OwnerShell>
  );
}
