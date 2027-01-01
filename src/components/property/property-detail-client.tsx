"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  GraduationCap,
  Check,
  Flag,
  MessageCircle,
  Star,
  AlertTriangle,
  Users,
  BedDouble,
  Home,
} from "lucide-react";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { PropertyGallery } from "./property-gallery";
import { PropertyHeader } from "./property-header";
import { PropertyFacilities } from "./property-facilities";
import { PropertyLocation } from "./property-location";
import { PropertyAvailability } from "./property-availability";
import { PropertyOwnerCard } from "./property-owner";
import { PropertyCard } from "./property-card";
import {
  PropertyFoodSection,
  PropertyGettingAroundSection,
  PropertyHouseRulesSection,
  PropertyLanguagesSection,
} from "./property-discovery-sections";
import { WhatThisPgOffers } from "./property-feature-badge";
import {
  PropertySafetySection,
  PropertyShortStaySection,
} from "./property-trust-sections";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select, Textarea } from "@/components/ui/input";
import { formatINR, formatShortDate } from "@/lib/utils";
import { formatDistance } from "@/lib/distance";
import { hasSafetyInfo, hasShortStayInfo } from "@/lib/property-features";
import { calculateMonthlyCost, getStartingRent } from "@/lib/property-utils";
import { getGenderDisplayLabel } from "@/components/property/accommodation-badge";
import { formatRelativeTime, isAvailabilityStale } from "@/lib/utils";

export function PropertyDetailClient({ propertyId }: { propertyId: string }) {
  const {
    properties,
    owners,
    currentStudent,
    enquiries,
    session,
    markViewed,
    trackPropertyEvent,
    submitReport,
    submitReview,
    replyToReview,
  } = useMarketplace();
  const { t } = useLanguage();
  const searchParams = useSearchParams();

  const property = properties.find((p) => p.id === propertyId);
  const owner = property ? owners.find((o) => o.id === property.ownerId) : undefined;

  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Wrong price");
  const [reportDetails, setReportDetails] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [selectedCostRoomId, setSelectedCostRoomId] = useState<string>("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewRoom, setReviewRoom] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const hasEnquired = property
    ? enquiries.some((e) => e.propertyId === property.id && e.studentId === currentStudent.id)
    : false;
  const isOwnerOfProperty = Boolean(
    property && session.isAuthenticated && session.role === "owner" && session.userId === property.ownerId
  );

  useEffect(() => {
    if (property) {
      markViewed(property.id);
    }
  }, [property, markViewed]);

  // Privacy-safe QR attribution: record one deduplicated QR_SCAN per session when opened via ?src=qr
  useEffect(() => {
    if (!property || searchParams.get("src") !== "qr") return;
    if (property.verificationStatus !== "verified") return;
    try {
      const key = `kovai_qr_scan_${property.id}`;
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, "1");
        trackPropertyEvent(property.id, "QR_SCAN");
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, [property, searchParams, trackPropertyEvent]);

  // Privacy-safe deduplicated feature section engagement metrics
  useEffect(() => {
    if (!property || property.verificationStatus !== "verified") return;
    try {
      if (hasShortStayInfo(property)) {
        const key = `kovai_shortstay_view_${property.id}`;
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, "1");
          trackPropertyEvent(property.id, "SHORT_STAY_VIEW");
        }
      }
      if (hasSafetyInfo(property)) {
        const key = `kovai_safety_view_${property.id}`;
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, "1");
          trackPropertyEvent(property.id, "SAFETY_SECTION_VIEW");
        }
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, [property, trackPropertyEvent]);

  if (!property) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<Home className="h-6 w-6" />}
          title={t("property.notFoundTitle")}
          description={t("property.notFoundDesc")}
          actionLabel={t("property.exploreAvailable")}
          actionHref="/explore"
        />
      </div>
    );
  }

  const startingRent = getStartingRent(property);
  const primaryRoom = property.rooms.reduce(
    (min, r) => (r.monthlyRent < min.monthlyRent ? r : min),
    property.rooms[0]
  );
  const costRoom =
    property.rooms.find((r) => r.id === selectedCostRoomId) ?? primaryRoom;
  const monthlyCost = calculateMonthlyCost(property, costRoom);
  const lastUpdatedTs = property.updatedAt ?? property.availability.lastUpdatedAt;
  const staleListing = isAvailabilityStale(property.availability.lastUpdatedAt);

  const similarProperties = properties
    .filter((p) => p.id !== property.id && p.listingStatus === "active")
    .filter((p) => p.location.area === property.location.area || p.gender === property.gender)
    .slice(0, 3);

  const whatsappHref = session.isAuthenticated
    ? `/api/contact/owner/${encodeURIComponent(property.id)}?room=${encodeURIComponent(primaryRoom?.label ?? "")}`
    : `/login?next=${encodeURIComponent(`/property/${property.id}`)}`;
  const whatsappAvailable = owner?.hasWhatsapp !== false;

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!property || reportSubmitting) return;
    setReportError("");
    setReportSubmitting(true);
    try {
      const res = await submitReport({
        propertyId: property.id,
        reason: reportReason,
        details: reportDetails,
      });
      if (res.ok) {
        setReportOpen(false);
        setReportDetails("");
      } else {
        setReportError(res.error ?? "Could not submit report. Please try again.");
      }
    } finally {
      setReportSubmitting(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!property || !reviewComment.trim()) return;
    const res = await submitReview({
      propertyId: property.id,
      rating: reviewRating,
      comment: reviewComment,
      roomContext: reviewRoom || undefined,
    });
    if (res.ok) {
      setReviewComment("");
      setReviewRoom("");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 pb-28 lg:pb-14">
      <div className="space-y-6">
        <PropertyHeader property={property} />
        <PropertyGallery images={property.images} propertyName={property.name} />
      </div>

      {/* Main 2-column content */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-10 min-w-0">
          {/* Clean info blocks */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="rounded-xl border border-border bg-surface/60 p-3.5 shadow-[var(--shadow-subtle)]">
              <p className="text-[11px] font-medium text-muted-foreground">{t("property.rent")}</p>
              <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                {startingRent > 0 ? `${formatINR(startingRent)}${t("common.perMonth")}` : t("property.onRequest")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface/60 p-3.5 shadow-[var(--shadow-subtle)]">
              <p className="text-[11px] font-medium text-muted-foreground">{t("property.roomType")}</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {primaryRoom?.label ?? t("common.sharedRoom")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface/60 p-3.5 shadow-[var(--shadow-subtle)]">
              <p className="text-[11px] font-medium text-muted-foreground">{t("property.availability")}</p>
              <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                {t("common.bedAvailable", { count: property.availability.availableBeds })}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface/60 p-3.5 shadow-[var(--shadow-subtle)]">
              <p className="text-[11px] font-medium text-muted-foreground">{t("property.suitableFor")}</p>
              <p className="mt-1 text-sm font-semibold text-foreground flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" /> {t("property.students")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface/60 p-3.5 shadow-[var(--shadow-subtle)] col-span-2 sm:col-span-2 lg:col-span-1">
              <p className="text-[11px] font-medium text-muted-foreground">{t("property.accommodationFor")}</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {(() => {
                  const g = getGenderDisplayLabel(property.gender);
                  return g === "Girls" ? t("common.girls") : g === "Mixed" ? t("common.mixed") : t("common.boys");
                })()}
              </p>
            </div>
          </div>

          {/* Truthful feature discovery summary — shows ONLY features with real data */}
          <WhatThisPgOffers property={property} />

          {/* Prominent Short-Stay / Parent Visit card (only when owner offers short stay) */}
          <PropertyShortStaySection property={property} />

          {/* Primary daily-life differentiators: Languages Spoken (top) + Food & Cooking */}
          <div className="grid gap-4 md:grid-cols-2">
            <PropertyLanguagesSection property={property} />
            <PropertyFoodSection property={property} />
          </div>

          {/* Description & Highlights */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">{t("property.aboutProperty")}</h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-secondary-text">
              {property.description}
            </p>
            {property.highlights.length > 0 && (
              <ul className="grid gap-2.5 sm:grid-cols-2 pt-2">
                {property.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="h-4 w-4 mt-0.5 shrink-0 text-success" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Rooms & Pricing */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">{t("property.roomsAndRent")}</h2>
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">{t("property.roomType")}</th>
                    <th className="px-4 py-3">{t("filters.monthlyRent")}</th>
                    <th className="px-4 py-3">{t("property.deposit")}</th>
                    <th className="px-4 py-3">{t("property.specs")}</th>
                    <th className="px-4 py-3 text-right">{t("property.bedsOpenHeader")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {property.rooms.map((room) => (
                    <tr key={room.id} className="hover:bg-surface/40">
                      <td className="px-4 py-3.5 font-medium text-foreground whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <BedDouble className="h-4 w-4 text-muted-foreground shrink-0" />
                          {room.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-foreground tabular-nums whitespace-nowrap">
                        {formatINR(room.monthlyRent)}
                      </td>
                      <td className="px-4 py-3.5 text-secondary-text tabular-nums whitespace-nowrap">
                        {formatINR(room.deposit)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {[
                          room.attachedBathroom ? t("property.attachedBath") : t("property.commonBath"),
                          room.ac ? t("property.ac") : t("property.nonAc"),
                        ].join(" · ")}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span
                          className={
                            room.availableBeds > 0
                              ? "text-xs font-semibold text-success"
                              : "text-xs font-medium text-muted-foreground"
                          }
                        >
                          {room.availableBeds > 0
                            ? t("common.bedsOpen", { count: room.availableBeds })
                            : t("property.full")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
              <span>
                {t("property.noticeLine", {
                  days: property.noticePeriodDays,
                  time: formatRelativeTime(lastUpdatedTs),
                })}
              </span>
              {staleListing && (
                <span className="inline-flex items-center gap-1 font-medium text-warning">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t("property.availabilityMayChange")}
                </span>
              )}
            </p>
          </section>

          {/* House Rules — prominent structured card on desktop, compact collapsible accordion on mobile */}
          <PropertyHouseRulesSection property={property} />

          {/* Real Monthly Cost Breakdown */}
          <section aria-labelledby="monthly-cost-heading" className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="monthly-cost-heading" className="text-lg font-semibold text-foreground">
                  {t("property.monthlyCost")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("property.monthlyCostSub")}
                </p>
              </div>
              {property.rooms.length > 1 && (
                <select
                  aria-label="Select room for cost estimate"
                  value={costRoom?.id ?? ""}
                  onChange={(e) => setSelectedCostRoomId(e.target.value)}
                  className="h-10 sm:h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong focus-visible:border-primary cursor-pointer"
                >
                  {property.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} ({formatINR(r.monthlyRent)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="divide-y divide-border text-sm">
              {monthlyCost.items.map((item) => (
                <div key={item.key} className="flex items-center justify-between py-2.5">
                  <span className="text-secondary-text">{item.label}</span>
                  <span
                    className={
                      item.status === "amount"
                        ? "font-medium text-foreground tabular-nums"
                        : item.status === "included"
                          ? "text-xs font-semibold text-success"
                          : "text-xs text-muted-foreground"
                    }
                  >
                    {item.status === "amount" && item.amount !== null
                      ? formatINR(item.amount)
                      : item.status === "included"
                        ? t("common.included")
                        : t("common.notSpecified")}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-3 font-semibold text-foreground">
                <span>{t("property.estimatedMonthly")}</span>
                <span className="text-base tabular-nums">
                  {formatINR(monthlyCost.estimatedMonthlyTotal)}
                  {monthlyCost.hasUnspecifiedCharges ? "+" : ""}
                </span>
              </div>
            </div>

            {monthlyCost.hasUnspecifiedCharges && (
              <p className="text-xs text-muted-foreground">
                {t("property.unspecifiedNote")}
              </p>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-foreground">{t("property.securityDeposit")}</p>
                <p className="text-[11px] text-muted-foreground">{t("property.securityDepositSub")}</p>
              </div>
              <span className="font-semibold text-foreground tabular-nums">
                {formatINR(monthlyCost.securityDeposit)}
              </span>
            </div>
          </section>

          {/* Facilities */}
          <PropertyFacilities facilities={property.facilities} />

          {/* Nearby Colleges — Major Differentiator */}
          <section aria-labelledby="nearby-colleges-heading" className="space-y-4">
            <h2 id="nearby-colleges-heading" className="text-lg font-semibold text-foreground">
              {t("property.nearbyColleges")}
            </h2>
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {property.nearbyColleges.map((nc) => {
                const isPreferred = currentStudent.collegeId === nc.collegeId;
                return (
                  <div
                    key={nc.collegeId}
                    className={`flex items-center justify-between gap-4 px-4 py-3.5 ${
                      isPreferred ? "bg-primary-subtle/60" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                        <GraduationCap className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {nc.shortName}
                          <span className="hidden sm:inline font-normal text-muted-foreground">
                            {" "}— {nc.collegeName}
                          </span>
                        </p>
                        {isPreferred && (
                          <p className="text-xs font-medium text-primary">
                            {formatDistance(nc.distanceKm)} from your college
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                      {formatDistance(nc.distanceKm)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Location */}
          <PropertyLocation property={property} />

          {/* Commute Reality — separate from Leaflet map & Google Maps directions */}
          <PropertyGettingAroundSection property={property} />

          {/* Safety & Local Reality — factual owner-provided safety/water/monsoon info */}
          <PropertySafetySection property={property} />

          {/* Reviews — Honest, never fake */}
          <section aria-labelledby="reviews-heading" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="reviews-heading" className="text-lg font-semibold text-foreground">
                {t("property.studentReviews")}
              </h2>
              {property.rating !== null && (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-foreground">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  {property.rating.toFixed(1)} · {t("common.reviewCount", { count: property.reviewsCount })}
                </span>
              )}
            </div>

            {property.reviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-8 text-center">
                <p className="text-sm font-semibold text-foreground">{t("common.noReviewsYet")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("property.noReviewsDesc")}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {property.reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-xl border border-border bg-card p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{rev.studentName}</p>
                        <p className="text-xs text-muted-foreground">
                          {rev.college} · Stayed {rev.stayedDuration}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded bg-surface border border-border px-1.5 py-0.5 text-xs font-semibold">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {rev.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-secondary-text">{rev.comment}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {rev.roomContext ? `${rev.roomContext} · ` : ""}Posted {formatShortDate(rev.createdAt)}
                    </p>
                    {rev.ownerReply && (
                      <div className="mt-2 rounded-lg bg-surface border border-border px-3 py-2 text-xs">
                        <p className="font-semibold text-foreground">Owner response</p>
                        <p className="mt-0.5 text-secondary-text">{rev.ownerReply.message}</p>
                      </div>
                    )}
                    {isOwnerOfProperty && !rev.ownerReply && (
                      <div className="pt-2 flex gap-2">
                        <input
                          type="text"
                          placeholder="Write an owner reply..."
                          value={replyDrafts[rev.id] ?? ""}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                          }
                          className="h-9 flex-1 rounded-md border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground transition-colors hover:border-border-strong focus-visible:border-primary"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const msg = replyDrafts[rev.id];
                            if (!msg?.trim()) return;
                            replyToReview(property.id, rev.id, msg);
                          }}
                        >
                          Reply
                        </Button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}

            {hasEnquired && (
              <form
                onSubmit={handleReviewSubmit}
                className="rounded-xl border border-border bg-surface/60 p-5 space-y-3"
              >
                <p className="text-sm font-semibold text-foreground">
                  Share your experience (enabled via your enquiry)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Rating"
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                  >
                    <option value={5}>5 — Excellent</option>
                    <option value={4}>4 — Good</option>
                    <option value={3}>3 — Average</option>
                    <option value={2}>2 — Below average</option>
                    <option value={1}>1 — Poor</option>
                  </Select>
                  <Select
                    label="Room context (optional)"
                    value={reviewRoom}
                    onChange={(e) => setReviewRoom(e.target.value)}
                  >
                    <option value="">Select room</option>
                    {property.rooms.map((r) => (
                      <option key={r.id} value={r.label}>{r.label}</option>
                    ))}
                  </Select>
                </div>
                <Textarea
                  label="Your review"
                  placeholder="Share honest feedback on cleanliness, Wi-Fi, food, or responsiveness..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  required
                />
                <Button type="submit" size="sm">Post Review</Button>
              </form>
            )}
          </section>

          {/* Report inaccurate listing */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              {t("property.noticeOutdated")}
            </p>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-secondary-text transition-colors hover:bg-danger-subtle hover:text-danger cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              {t("property.reportListing")}
            </button>
          </div>
        </div>

        {/* Sticky Right Column */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="lg:sticky lg:top-24 space-y-5">
            <PropertyAvailability availability={property.availability} />
            <PropertyOwnerCard
              property={property}
              owner={owner}
              enquiryOpen={enquiryOpen}
              onOpenEnquiry={() => setEnquiryOpen(true)}
              onCloseEnquiry={() => setEnquiryOpen(false)}
            />
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similarProperties.length > 0 && (
        <section className="mt-16 border-t border-border pt-10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-foreground">{t("property.similarStays")}</h2>
            <Link href="/explore" className="text-sm font-semibold text-primary hover:underline">
              {t("common.viewAll")}
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similarProperties.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-background/95 backdrop-blur-sm px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden shadow-[0_-4px_16px_rgb(15_23_42/0.06)]">
        <div className="min-w-0 shrink-0 pr-1">
          <p className="text-[15px] sm:text-base font-semibold text-foreground leading-none tabular-nums">
            {startingRent > 0 ? formatINR(startingRent) : "Enquire"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {startingRent > 0 ? t("common.perMonthFull") : t("property.rent")}
          </p>
        </div>
        <Button
          variant="outline"
          size="lg"
          className="flex-1 min-w-0 px-2.5 text-xs sm:text-sm"
          onClick={() => setEnquiryOpen(true)}
        >
          {t("property.imInterested")}
        </Button>
        {whatsappAvailable ? (
          <a
            href={whatsappHref}
            target={session.isAuthenticated ? "_blank" : undefined}
            rel={session.isAuthenticated ? "noopener noreferrer" : undefined}
            className="inline-flex h-11 flex-1 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            {session.isAuthenticated ? "WhatsApp" : t("nav.login")}
          </a>
        ) : (
          <Button size="lg" className="flex-1 min-w-0 px-2.5 text-xs sm:text-sm" onClick={() => setEnquiryOpen(true)}>
            Contact
          </Button>
        )}
      </div>

      {/* Report Modal */}
      <Modal
        open={reportOpen}
        onClose={() => {
          setReportOpen(false);
          setReportError("");
        }}
        title="Report this listing"
        description={`Help us keep Kovai PG accurate for ${property.name}.`}
      >
        {!session.isAuthenticated ? (
          <div className="space-y-4 py-2 text-center">
            <p className="text-sm text-secondary-text">
              Please sign in to report inaccurate or suspicious listings so our moderation team can follow up.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setReportOpen(false)}>
                Cancel
              </Button>
              <Link
                href={`/login?next=${encodeURIComponent(`/property/${property.id}`)}`}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
              >
                Sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleReportSubmit} className="space-y-4">
            <Select
              label="Reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            >
              <option>Wrong price</option>
              <option>Wrong location</option>
              <option>Wrong accommodation type</option>
              <option>Wrong Boys/Girls category</option>
              <option>Wrong accommodation category</option>
              <option>Safety information appears incorrect</option>
              <option>Water information appears incorrect</option>
              <option>CCTV/security claim appears incorrect</option>
              <option>Waterlogging information appears incorrect</option>
              <option>Property already occupied</option>
              <option>Fake listing</option>
              <option>Suspicious owner</option>
              <option>Misleading information</option>
              <option>Inappropriate content</option>
              <option>Other</option>
            </Select>
            <Textarea
              label="Additional details (optional)"
              placeholder="Share what looked inaccurate when you contacted or visited..."
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
            />
            {reportError && (
              <p role="alert" className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
                {reportError}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setReportOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" className="flex-1" loading={reportSubmitting} disabled={reportSubmitting}>
                {reportSubmitting ? "Submitting..." : "Submit Report"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
