import type { Metadata, Viewport } from "next";
import { AdminPwaManager } from "@/components/admin/admin-pwa-manager";

export const metadata: Metadata = {
  title: {
    default: "Kovai PG Admin",
    template: "%s | Kovai PG Admin",
  },
  description: "Property & Marketplace Management portal for Kovai PG administrators.",
  applicationName: "Kovai PG Admin",
  manifest: "/admin/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Kovai PG Admin",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/brand/kovaipg-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/brand/kovaipg-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/brand/kovaipg-icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2442AD",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminPwaManager>{children}</AdminPwaManager>;
}
