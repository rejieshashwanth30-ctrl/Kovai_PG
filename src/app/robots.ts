import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/explore", "/property/", "/owners/", "/about", "/help", "/contact", "/how-it-works", "/features", "/privacy", "/terms"],
      disallow: ["/admin/", "/student/", "/owner/", "/saved", "/enquiries", "/profile", "/api/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
