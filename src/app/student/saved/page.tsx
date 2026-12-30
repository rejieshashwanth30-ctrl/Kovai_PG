"use client";

import Link from "next/link";
import { Heart, Bell } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { PropertyCard } from "@/components/property/property-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { formatINR } from "@/lib/utils";
import { getStartingRent } from "@/lib/property-utils";

export default function StudentSavedPage() {
  const { properties, savedIds, notifications } = useMarketplace();
  const savedProperties = properties.filter((p) => savedIds.includes(p.id));
  const alerts = notifications.filter(
    (n) => n.role === "student" && n.kind === "availability_alert" && !n.read
  );

  return (
    <StudentShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Your Saved PGs</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare rent, distance, and open beds across your shortlisted properties.
          </p>
        </header>

        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-success-border bg-success-subtle px-4 py-3 text-sm"
          >
            <div className="flex items-start gap-2.5">
              <Bell className="h-4 w-4 mt-0.5 text-success shrink-0" />
              <div>
                <p className="font-semibold text-foreground">{alert.title}</p>
                <p className="text-xs text-secondary-text">{alert.description}</p>
              </div>
            </div>
            {alert.href && (
              <Link href={alert.href} className="text-xs font-semibold text-success hover:underline shrink-0">
                Inspect →
              </Link>
            )}
          </div>
        ))}

        {savedProperties.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-6 w-6" />}
            title="No saved PGs yet"
            description="Save properties you like and compare them later."
            actionLabel="Explore PGs"
            actionHref="/explore"
          />
        ) : (
          <>
            {/* Quick side-by-side comparison table */}
            {savedProperties.length >= 2 && (
              <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead className="border-b border-border bg-surface text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Property</th>
                      <th className="px-4 py-3">Area</th>
                      <th className="px-4 py-3">Starting Rent</th>
                      <th className="px-4 py-3">Nearest College</th>
                      <th className="px-4 py-3">Open Beds</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {savedProperties.map((p) => (
                      <tr key={p.id} className="hover:bg-surface/40">
                        <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                          <Link href={`/property/${p.id}`} className="hover:text-primary hover:underline">
                            {p.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-secondary-text whitespace-nowrap">{p.location.area}</td>
                        <td className="px-4 py-3 font-semibold tabular-nums whitespace-nowrap">
                          {formatINR(getStartingRent(p))}/mo
                        </td>
                        <td className="px-4 py-3 text-secondary-text whitespace-nowrap">
                          {p.nearbyColleges[0]
                            ? `${p.nearbyColleges[0].shortName} (${p.nearbyColleges[0].distanceKm} km)`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={p.availability.availableBeds > 0 ? "text-success font-semibold text-xs" : "text-danger font-medium text-xs"}>
                            {p.availability.availableBeds > 0 ? `${p.availability.availableBeds} beds` : "Full"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedProperties.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          </>
        )}
      </div>
    </StudentShell>
  );
}
