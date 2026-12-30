"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap, MapPin, Heart, MessageSquare, Clock, Bell } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { PropertyCard } from "@/components/property/property-card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";
import { formatINR, formatRelativeTime } from "@/lib/utils";
import { rankRecommendedProperties } from "@/lib/property-utils";
import { getGreetingByTime } from "@/lib/listing-health";

export function StudentDashboardView() {
  const { properties, savedIds, recentlyViewedIds, enquiries, notifications, currentStudent } =
    useMarketplace();

  const preferredCollege = DEMO_COLLEGES.find((c) => c.id === currentStudent.collegeId);
  const recommended = rankRecommendedProperties(properties, currentStudent, DEMO_COLLEGES).slice(0, 3);

  const savedProperties = properties.filter((p) => savedIds.includes(p.id));
  const recentViewed = recentlyViewedIds
    .map((id) => properties.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 3);
  const myEnquiries = enquiries.filter((e) => e.studentId === currentStudent.id).slice(0, 3);
  const availabilityAlerts = notifications.filter(
    (n) => n.role === "student" && n.kind === "availability_alert" && !n.read
  );

  const firstName = currentStudent.name.split(" ")[0];

  return (
    <StudentShell>
      <div className="space-y-9">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {getGreetingByTime()}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick up where you left off and compare PGs near{" "}
              {preferredCollege?.shortName ?? currentStudent.preferredArea ?? "your campus"}.
            </p>
          </div>
          <Link
            href={
              preferredCollege
                ? `/explore?college=${encodeURIComponent(preferredCollege.id)}&sort=distance`
                : "/explore"
            }
            className={buttonStyles("primary", "md", "shrink-0")}
          >
            Explore PGs <ArrowRight className="h-4 w-4" />
          </Link>
        </header>

        {/* Availability Alerts */}
        {availabilityAlerts.length > 0 && (
          <section className="space-y-2.5">
            {availabilityAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-success-border bg-success-subtle px-4 py-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <Bell className="h-4 w-4 mt-0.5 text-success shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                    <p className="text-xs text-secondary-text">{alert.description}</p>
                  </div>
                </div>
                {alert.href && (
                  <Link href={alert.href} className="text-xs font-semibold text-success hover:underline shrink-0">
                    View PG →
                  </Link>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Preferences summary */}
        <section className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <GraduationCap className="h-4 w-4 text-primary" />
              {preferredCollege?.shortName ?? "College not set"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-secondary-text">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              {currentStudent.preferredArea ?? "Any area"}
            </span>
            <span className="text-secondary-text">
              Budget: {formatINR(currentStudent.budgetMin ?? 4500)}–{formatINR(currentStudent.budgetMax ?? 9000)}/mo
            </span>
          </div>
          <Link href="/student/preferences" className="text-xs font-semibold text-primary hover:underline shrink-0">
            Edit preferences
          </Link>
        </section>

        {/* Recommended for you — deterministic rule-based ranking */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Recommended for you</h2>
              <p className="text-xs text-muted-foreground">
                Matched by budget, room availability, distance, food, Wi-Fi, and AC preferences.
              </p>
            </div>
            <Link href="/explore" className="text-xs font-semibold text-primary hover:underline">
              See all
            </Link>
          </div>
          {recommended.length === 0 ? (
            <EmptyState
              icon={<GraduationCap className="h-5 w-5" />}
              title="No strong matches yet."
              description="Try expanding your budget or distance preference."
              actionLabel="Edit preferences"
              actionHref="/student/preferences"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recommended.map(({ property, distanceKm, referenceLabel }) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  distanceKm={distanceKm}
                  referenceLabel={referenceLabel}
                  compact
                />
              ))}
            </div>
          )}
        </section>

        {/* Saved PGs */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Saved PGs</h2>
            <Link href="/student/saved" className="text-xs font-semibold text-primary hover:underline">
              Manage ({savedProperties.length})
            </Link>
          </div>
          {savedProperties.length === 0 ? (
            <EmptyState
              icon={<Heart className="h-5 w-5" />}
              title="No saved PGs yet"
              description="Save properties you like and compare them later."
              actionLabel="Explore PGs"
              actionHref="/explore"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedProperties.slice(0, 3).map((p) => (
                <PropertyCard key={p.id} property={p} compact />
              ))}
            </div>
          )}
        </section>

        {/* Recent Enquiries */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Recent enquiries</h2>
            <Link href="/student/enquiries" className="text-xs font-semibold text-primary hover:underline">
              View timeline
            </Link>
          </div>
          {myEnquiries.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title="No enquiries sent yet"
              description="Click 'I'm Interested' on any property to send an enquiry directly to the owner."
              actionLabel="Browse PGs"
              actionHref="/explore"
            />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
              {myEnquiries.map((enq) => (
                <Link
                  key={enq.id}
                  href="/student/enquiries"
                  className="flex flex-col gap-2 p-4 hover:bg-surface sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{enq.propertyName}</p>
                    <p className="text-xs text-muted-foreground">
                      {enq.propertyArea} · {enq.roomTypeLabel} · {formatRelativeTime(enq.updatedAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      enq.status === "contacted"
                        ? "success"
                        : enq.status === "viewed"
                          ? "primary"
                          : enq.status === "closed"
                            ? "neutral"
                            : "warning"
                    }
                    className="self-start sm:self-center capitalize"
                  >
                    {enq.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recently Viewed */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-lg font-semibold text-foreground">Recently viewed</h2>
            </div>
            <Link href="/student/recently-viewed" className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          {recentViewed.length === 0 ? (
            <p className="text-sm text-muted-foreground">Properties you open will appear here.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentViewed.map((p) => (
                <PropertyCard key={p.id} property={p} compact />
              ))}
            </div>
          )}
        </section>
      </div>
    </StudentShell>
  );
}
