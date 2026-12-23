import { Suspense } from "react";
import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { BottomNavigation } from "@/components/dashboard/bottom-navigation";
import { ExploreClient } from "@/components/explore/explore-client";
import { PropertyCardSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Explore PGs, Hostels & Shared Rooms in Coimbatore",
  description:
    "Compare verified PGs, hostels, and shared rooms in Peelamedu, Saravanampatti, Gandhipuram, RS Puram, and more by distance from your college.",
};

export default function ExplorePage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Header />
      <main className="flex-1 flex flex-col pb-20 md:pb-6">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl w-full px-4 py-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <PropertyCardSkeleton key={i} />
              ))}
            </div>
          }
        >
          <ExploreClient />
        </Suspense>
      </main>
      <BottomNavigation variant="marketplace" />
    </div>
  );
}
