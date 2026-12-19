import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { PropertyDetailClient } from "@/components/property/property-detail-client";
import { DEMO_PROPERTIES, getStartingRent } from "@/data/demo-properties";
import { formatINR } from "@/lib/utils";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const property = DEMO_PROPERTIES.find((p) => p.id === id);

  if (!property) {
    return {
      title: "Property Details",
      description: "View PG, hostel, and shared room details on Kovai PG.",
    };
  }

  const rent = getStartingRent(property);
  return {
    title: `${property.name} — ${property.location.area}, Coimbatore`,
    description: `${property.type} for ${property.gender} in ${property.location.area}, Coimbatore starting at ${formatINR(rent)}/month. ${property.availability.availableBeds} beds available.`,
  };
}

export default async function PropertyDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1">
        <PropertyDetailClient propertyId={id} />
      </main>
      <div className="hidden lg:block">
        <Footer />
      </div>
    </div>
  );
}
