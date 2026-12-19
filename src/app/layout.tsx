import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://kovaipg.in"),
  title: {
    default: "Kovai PG — Find PGs, Hostels & Rooms in Coimbatore",
    template: "%s | Kovai PG",
  },
  description:
    "Discover verified PGs, hostels and shared rooms across Coimbatore. Compare rent, facilities, availability and distance from your college.",
  applicationName: "Kovai PG",
  keywords: [
    "Coimbatore PG",
    "PG near PSG Tech",
    "Peelamedu PG",
    "Saravanampatti hostel",
    "student accommodation Coimbatore",
    "Kovai PG",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/brand/kovaipg-favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/kovaipg-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/brand/kovaipg-icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  openGraph: {
    title: "Kovai PG — Find PGs, Hostels & Rooms in Coimbatore",
    description:
      "Find. Compare. Stay. Discover verified PGs, hostels and shared rooms near your college or workplace in Coimbatore.",
    type: "website",
    locale: "en_IN",
    siteName: "Kovai PG",
    images: [
      {
        url: "/brand/kovaipg-og.jpg",
        width: 1344,
        height: 756,
        alt: "Kovai PG — Find. Compare. Stay.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kovai PG — Find PGs, Hostels & Rooms in Coimbatore",
    description:
      "Find. Compare. Stay. Discover verified PGs, hostels and shared rooms across Coimbatore.",
    images: ["/brand/kovaipg-og.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2442AD",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
