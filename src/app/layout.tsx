import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter, Noto_Sans_Tamil, Noto_Sans_Malayalam, Noto_Sans_Telugu } from "next/font/google";
import { Providers } from "@/components/providers";
import { getSiteUrl } from "@/lib/site-url";
import { LOCALE_COOKIE_NAME, LOCALE_META, resolveLocale } from "@/lib/i18n";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-ta",
  display: "swap",
  preload: false,
});

const notoMalayalam = Noto_Sans_Malayalam({
  subsets: ["malayalam"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-ml",
  display: "swap",
  preload: false,
});

const notoTelugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-te",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);

  return (
    <html
      lang={LOCALE_META[locale].htmlLang}
      className={`${inter.variable} ${notoTamil.variable} ${notoMalayalam.variable} ${notoTelugu.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers initialLocale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
