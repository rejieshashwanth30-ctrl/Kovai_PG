import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kovaipg.vercel.app";
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/explore",
    "/how-it-works",
    "/features",
    "/about",
    "/contact",
    "/help",
    "/terms",
    "/privacy",
  ].map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : path === "/explore" ? 0.9 : 0.5,
  }));

  try {
    const prisma = await getDb();
    const properties = await prisma.property.findMany({
      where: {
        listingStatus: { in: ["active", "full"] },
        verificationStatus: "verified",
      },
      select: { id: true, availabilityUpdatedAt: true },
    });
    const propertyRoutes: MetadataRoute.Sitemap = properties.map((p) => ({
      url: `${base}/property/${p.id}`,
      lastModified: p.availabilityUpdatedAt,
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));
    return [...staticRoutes, ...propertyRoutes];
  } catch {
    return staticRoutes;
  }
}
