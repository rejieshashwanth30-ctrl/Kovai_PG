# Kovai PG — Find. Compare. Stay.

Coimbatore-focused student accommodation discovery marketplace built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Lucide Icons**, and **Leaflet**.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

For a production build:

```bash
npm run typecheck
npm run build
npm run start
```

## Main Routes

- **Public**: `/`, `/explore`, `/property/[id]`, `/login`, `/register`, `/about`, `/contact`, `/help`, `/terms`, `/privacy`, `/offline`
- **Student**: `/student`, `/student/saved`, `/student/enquiries`, `/student/preferences`, `/student/notifications`, `/student/profile`
- **Owner**: `/owner`, `/owner/properties`, `/owner/properties/new`, `/owner/properties/[id]/edit`, `/owner/availability`, `/owner/enquiries`, `/owner/analytics`, `/owner/profile`
- **Admin**: `/admin`, `/admin/properties`, `/admin/owners`, `/admin/students`, `/admin/enquiries`, `/admin/verification`, `/admin/reports`, `/admin/locations`, `/admin/analytics`, `/admin/settings`

## Backend-Ready Architecture

This phase ships full interactive UI powered by clearly isolated demo data (`dataSource: "demo"`), ready to swap with:

- **Neon PostgreSQL + Prisma**: Replace `src/data/demo-*.ts` and `src/data/locations.ts` with Prisma queries matching the typed entities in `src/types/domain.ts`.
- **Supabase Auth**: Replace the local session methods inside `src/context/marketplace-context.tsx` with server-verified Supabase Auth sessions & role guards.
- **Supabase Storage**: Connect Step 5 of `src/components/owner/property-form-wizard.tsx` to signed upload URLs.
- **Google Maps Platform / Mapbox**: Replace `src/components/search/property-map.tsx` while keeping the same `PropertyMapProps` interface and `lat`/`lng` coordinates.

> Owner phone numbers are masked across public UI views and direct enquiries open pre-filled WhatsApp links. No fake reviews or fake payment/booking screens are included.
