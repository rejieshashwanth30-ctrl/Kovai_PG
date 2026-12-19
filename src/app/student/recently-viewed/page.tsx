"use client";

import { History } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { PropertyCard } from "@/components/property/property-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";

export default function StudentRecentlyViewedPage() {
  const { properties, recentlyViewedIds } = useMarketplace();
  const list = recentlyViewedIds
    .map((id) => properties.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <StudentShell>
      <div className="space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Recently Viewed
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quickly return to PGs and hostels you inspected earlier.
          </p>
        </header>

        {list.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="No recently viewed PGs"
            description="Open any listing in Explore to keep track of it here."
            actionLabel="Explore PGs"
            actionHref="/explore"
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
