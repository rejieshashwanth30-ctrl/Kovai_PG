import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/explore", "/property/", "/about", "/help", "/contact"],
      disallow: ["/admin/", "/student/", "/owner/"],
    },
    sitemap: "https://kovaipg.in/sitemap.xml",
  };
}
