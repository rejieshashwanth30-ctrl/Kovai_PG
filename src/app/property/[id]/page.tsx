import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { PropertyDetailClient } from "@/components/property/property-detail-client";
import { getDb } from "@/lib/db";
import { buildPropertySeoSnippet } from "@/lib/property-features";
import { formatINR } from "@/lib/utils";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;

  try {
    const prisma = await getDb();
    const property = await prisma.property.findUnique({
      where: { id },
      select: {
        name: true,
        type: true,
        gender: true,
        area: true,
        availableBeds: true,
        listingStatus: true,
        verificationStatus: true,
        languagesSpoken: true,
        foodAvailable: true,
        foodTypes: true,
        dietaryOptions: true,
        selfCookingAllowed: true,
        kitchenAvailable: true,
        curfewTime: true,
        approxWalkTime: true,
        rooms: { select: { monthlyRent: true } },
      },
    });

    if (
      !property ||
      property.verificationStatus !== "verified" ||
      (property.listingStatus !== "active" && property.listingStatus !== "full")
    ) {
      return {
        title: "Property Details",
        description: "View PG, hostel, and shared room details on Kovai PG.",
      };
    }

    const rent =
      property.rooms.length > 0 ? Math.min(...property.rooms.map((r) => r.monthlyRent)) : 0;
    const extraSeo = buildPropertySeoSnippet(property);
    const baseDescription = `Student accommodation in ${property.area}, Coimbatore${
      rent > 0 ? ` starting at ${formatINR(rent)}/month` : ""
    }. ${property.availableBeds} ${property.availableBeds === 1 ? "bed" : "beds"} available.`;
    return {
      title: `${property.name} — ${property.area}, Coimbatore`,
      description: extraSeo ? `${baseDescription} ${extraSeo}` : baseDescription,
    };
  } catch {
    return {
      title: "Property Details",
      description: "View PG, hostel, and shared room details on Kovai PG.",
    };
  }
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
