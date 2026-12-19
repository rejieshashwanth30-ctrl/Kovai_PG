import type { MetadataRoute } from "next";
import { DEMO_PROPERTIES } from "@/data/demo-properties";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://kovaipg.in";
  const staticRoutes = [
    "",
    "/explore",
    "/how-it-works",
    "/features",
    "/about",
    "/contact",
    "/help",
    "/terms",
    "/privacy",
  ].map(
    (path) => ({
      url: `${base}${path}`,
      lastModified: new Date("2026-12-19"),
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : path === "/explore" ? 0.9 : 0.5,
    })
  );

  const propertyRoutes = DEMO_PROPERTIES.map((p) => ({
    url: `${base}/property/${p.id}`,
    lastModified: new Date(p.availability.lastUpdatedAt),
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  return [...staticRoutes, ...propertyRoutes];
}
