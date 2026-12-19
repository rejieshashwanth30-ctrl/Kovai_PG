import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kovai PG — Find. Compare. Stay.",
    short_name: "Kovai PG",
    description:
      "Discover verified PGs, hostels and shared rooms across Coimbatore near your college or workplace.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2442ad",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/brand/kovaipg-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/kovaipg-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/kovaipg-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
