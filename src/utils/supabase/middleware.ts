import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";
import {
  VISITOR_COOKIE_NAME,
  buildVisitorCookieOptions,
  isLikelyBot,
  isTrackablePublicPath,
  readCookieFromHeader,
} from "@/lib/visitor-analytics";
import {
  mintVisitorCookieValue,
  parseAndVerifyVisitorCookie,
} from "@/lib/visitor-cookie";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

function redirectWithCookies(url: URL, source: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  source.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie);
  });
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Protected private route boundaries enforced before rendering
  const isOwnerPublicAuth = pathname === "/owner/login" || pathname === "/owner/register";
  const isOwnerPrivate =
    pathname === "/owner" || (pathname.startsWith("/owner/") && !isOwnerPublicAuth);
  const isAdminPublicAuth =
    pathname === "/admin/login" ||
    pathname === "/admin/manifest.webmanifest" ||
    pathname === "/admin/sw.js" ||
    pathname === "/admin/offline.html";
  const isAdminPrivate =
    pathname === "/admin" || (pathname.startsWith("/admin/") && !isAdminPublicAuth);
  const isStudentPrivate =
    pathname === "/student" ||
    pathname.startsWith("/student/") ||
    pathname === "/profile" ||
    pathname === "/enquiries";

  const isPrivateRoute = isOwnerPrivate || isAdminPrivate || isStudentPrivate;

  // Fail CLOSED for private routes if Supabase auth configuration is missing
  if (!supabaseUrl || !supabaseKey) {
    if (isPrivateRoute) {
      return new NextResponse("Authentication service is temporarily unavailable.", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "private, no-store",
        },
      });
    }
    return NextResponse.next({ request: { headers: request.headers } });
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always validate session server-side via getUser() (refreshes expiring JWT cookies).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isPrivateRoute) {
    if (!user) {
      const loginTarget = isAdminPrivate
        ? "/admin/login"
        : isOwnerPrivate
          ? "/owner/login"
          : "/login";
      const url = new URL(loginTarget, request.url);
      url.searchParams.set("next", pathname);
      return redirectWithCookies(url, supabaseResponse);
    }

    const role = getRoleFromSupabaseUser(user);

    if (isAdminPrivate && role !== "admin") {
      const url = new URL("/admin/login", request.url);
      url.searchParams.set("error", "unauthorized");
      return redirectWithCookies(url, supabaseResponse);
    }

    if (isOwnerPrivate && role !== "owner" && role !== "admin") {
      const url = new URL("/owner/login", request.url);
      url.searchParams.set("error", "owner_required");
      return redirectWithCookies(url, supabaseResponse);
    }

    if (
      (pathname === "/student" || pathname.startsWith("/student/")) &&
      role !== "student" &&
      role !== "admin"
    ) {
      const url = new URL("/login", request.url);
      url.searchParams.set("error", "unauthorized");
      return redirectWithCookies(url, supabaseResponse);
    }

    // Prevent browser back-button from serving cached private HTML after logout
    supabaseResponse.headers.set("Cache-Control", "private, no-store, max-age=0");
  }

  // Issue first-party anonymous visitor cookie on initial public HTML navigation
  // so concurrent tabs/requests immediately share the same server-issued identity.
  // Never writes to the database on GET, never tracks bots/prefetch/API/admin routes.
  const isHtmlGet =
    request.method === "GET" &&
    (request.headers.get("accept") ?? "").includes("text/html") &&
    !request.headers.get("next-router-prefetch") &&
    request.headers.get("purpose") !== "prefetch";

  if (
    isHtmlGet &&
    !isAdminPrivate &&
    !isAdminPublicAuth &&
    isTrackablePublicPath(pathname) &&
    !isLikelyBot(request.headers.get("user-agent"))
  ) {
    const rawVid = readCookieFromHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME);
    if (!parseAndVerifyVisitorCookie(rawVid)) {
      const { cookieValue } = mintVisitorCookieValue();
      const secure =
        process.env.NODE_ENV === "production" ||
        request.headers.get("x-forwarded-proto") === "https" ||
        request.url.startsWith("https://");
      supabaseResponse.cookies.set(buildVisitorCookieOptions(cookieValue, secure));
    }
  }

  return supabaseResponse;
}

export const createClient = updateSession;
