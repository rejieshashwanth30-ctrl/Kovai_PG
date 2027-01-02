import type { NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

/**
 * Next.js 16 Proxy convention (replaces deprecated middleware.ts).
 * Keeps Supabase Auth session cookies fresh across requests.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|admin/sw.js|admin/manifest.webmanifest|admin/offline.html|api/analytics/|icon\\.png|apple-icon\\.png|brand/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
