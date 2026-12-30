"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BottomNavigation } from "@/components/dashboard/bottom-navigation";
import { PropertyCard } from "@/components/property/property-card";
import { PropertyCardSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";

export default function SavedPropertiesPage() {
  const { properties, savedIds, session, isHydrated } = useMarketplace();
  const savedList = properties.filter((p) => savedIds.includes(p.id));

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Header />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 pb-24 sm:px-6 md:pb-8 lg:px-8 space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Saved PGs
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your shortlisted accommodations across Coimbatore.
          </p>
        </header>

        {!isHydrated ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <PropertyCardSkeleton key={i} />
            ))}
          </div>
        ) : !session.isAuthenticated ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center space-y-4">
            <p className="text-sm text-secondary-text">
              Sign in to view and manage your saved PGs.
            </p>
            <Link href="/login?next=/saved" className={buttonStyles("primary", "md")}>
              Sign in
            </Link>
          </div>
        ) : savedList.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-6 w-6" />}
            title="You haven't saved any PGs yet."
            description="Explore nearby properties and save the ones you like."
            actionLabel="Explore PGs"
            actionHref="/explore"
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {savedList.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </main>
      <Footer />
      <BottomNavigation variant="marketplace" />
    </div>
  );
}
