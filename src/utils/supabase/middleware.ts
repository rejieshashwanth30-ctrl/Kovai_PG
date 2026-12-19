import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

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

  const pathname = request.nextUrl.pathname;

  // Protected private route boundaries enforced before rendering
  const isOwnerPublicAuth = pathname === "/owner/login" || pathname === "/owner/register";
  const isOwnerPrivate = pathname === "/owner" || (pathname.startsWith("/owner/") && !isOwnerPublicAuth);
  const isAdminPrivate = pathname === "/admin" || pathname.startsWith("/admin/");
  const isStudentPrivate = pathname === "/student" || pathname.startsWith("/student/");

  if (isOwnerPrivate || isAdminPrivate || isStudentPrivate) {
    if (!user) {
      const loginTarget = isOwnerPrivate ? "/owner/login" : "/login";
      const url = new URL(loginTarget, request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    const role = getRoleFromSupabaseUser(user);

    if (isAdminPrivate && role !== "admin") {
      const url = new URL("/login", request.url);
      url.searchParams.set("error", "unauthorized");
      return NextResponse.redirect(url);
    }

    if (isOwnerPrivate && role !== "owner" && role !== "admin") {
      const url = new URL("/owner/login", request.url);
      url.searchParams.set("error", "owner_required");
      return NextResponse.redirect(url);
    }

    if (isStudentPrivate && role !== "student" && role !== "admin") {
      const url = new URL("/login", request.url);
      url.searchParams.set("error", "unauthorized");
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const createClient = updateSession;
