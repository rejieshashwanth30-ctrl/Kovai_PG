import type { UserRole } from "@/types/domain";

/**
 * Maps Supabase Auth errors and HTTP auth failures to clean, user-friendly messages.
 * Never exposes raw internal error objects, stack traces, or backend details.
 */
export function mapAuthError(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const raw =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error && typeof error.message === "string"
        ? error.message
        : "";
  const code =
    error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code.toLowerCase()
      : "";
  const msg = raw.toLowerCase();

  if (
    code === "invalid_credentials" ||
    msg.includes("invalid login credentials") ||
    msg.includes("invalid email or password")
  ) {
    return "Invalid email or password.";
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    msg.includes("user already registered") ||
    msg.includes("already been registered") ||
    msg.includes("email address already")
  ) {
    return "An account with this email already exists. Please log in.";
  }

  if (
    code === "weak_password" ||
    msg.includes("password should be at least") ||
    msg.includes("weak password") ||
    msg.includes("password is too weak")
  ) {
    return "Please choose a stronger password (at least 8 characters).";
  }

  if (
    code === "validation_failed" ||
    code === "email_address_invalid" ||
    msg.includes("unable to validate email") ||
    msg.includes("invalid email")
  ) {
    return "Please enter a valid email address.";
  }

  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    msg.includes("too many requests") ||
    msg.includes("rate limit") ||
    msg.includes("security purposes")
  ) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  if (
    code === "user_banned" ||
    msg.includes("user is banned") ||
    msg.includes("account disabled")
  ) {
    return "This account is currently unavailable. Please contact support.";
  }

  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return "This older account still needs activation. Please contact support or sign in after it is confirmed.";
  }

  if (msg.includes("provider is not enabled") || msg.includes("unsupported provider")) {
    return "Google sign-in is not enabled yet. Please continue with email and password.";
  }

  if (
    code === "same_password" ||
    msg.includes("new password should be different")
  ) {
    return "Please choose a password different from your current password.";
  }

  if (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network request failed") ||
    msg.includes("load failed")
  ) {
    return "Unable to connect. Please check your internet connection.";
  }

  if (msg.includes("missing next_public_supabase")) {
    return "Authentication service is temporarily unavailable. Please try again shortly.";
  }

  return fallback;
}

export function mapAuthRedirectError(errorParam: string | null | undefined): string {
  switch (errorParam) {
    case "unauthorized":
      return "You don't have permission to access that page. Please sign in with an authorized account.";
    case "owner_required":
      return "An Owner account is required to access the Owner Dashboard.";
    case "auth_callback_failed":
      return "That sign-in or password reset link is invalid or has expired. Please try again.";
    case "session_expired":
      return "Your session has expired. Please sign in again.";
    default:
      return "";
  }
}

export function getDefaultDashboardForRole(role: UserRole): string {
  if (role === "admin") return "/admin";
  // OLX-style marketplace model: both Students and Owners land on the public marketplace.
  return "/";
}

export function sanitizePostAuthPath(nextParam: string | null | undefined, role: UserRole): string {
  const fallback = getDefaultDashboardForRole(role);
  if (!nextParam) return fallback;
  const trimmed = nextParam.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f]/.test(trimmed)
  ) {
    return fallback;
  }

  // Never bounce back into auth screens after successful login
  if (
    trimmed.startsWith("/login") ||
    trimmed.startsWith("/register") ||
    trimmed.startsWith("/owner/login") ||
    trimmed.startsWith("/owner/register") ||
    trimmed.startsWith("/admin/login") ||
    trimmed.startsWith("/auth/")
  ) {
    return fallback;
  }

  // Prevent redirecting into a portal the role cannot access
  if (trimmed.startsWith("/admin") && role !== "admin") return fallback;
  if (trimmed.startsWith("/owner") && role !== "owner" && role !== "admin") return fallback;
  if (trimmed.startsWith("/student") && role !== "student" && role !== "admin") return fallback;

  return trimmed;
}
