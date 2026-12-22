import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { PropertyDetailClient } from "@/components/property/property-detail-client";
import { getDb } from "@/lib/db";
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
    return {
      title: `${property.name} — ${property.area}, Coimbatore`,
      description: `Student accommodation in ${property.area}, Coimbatore${
        rent > 0 ? ` starting at ${formatINR(rent)}/month` : ""
      }. ${property.availableBeds} beds available.`,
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
