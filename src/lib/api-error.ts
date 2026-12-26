import crypto from "node:crypto";
import { NextResponse } from "next/server";

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const;

export function privateJson(body: unknown, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store");
  return NextResponse.json(body, { ...init, headers });
}

export function safeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function getPrismaErrorCode(err: unknown): string | null {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return null;
}

/**
 * Logs only safe error metadata (scope, error class name, Prisma code)
 * — never raw exception objects, SQL, database hosts, or stack traces.
 * Maps Prisma error codes consistently to HTTP status codes.
 */
export function handleApiError(
  scope: string,
  err: unknown,
  fallback = "Something went wrong. Please try again."
): NextResponse {
  if (err instanceof SyntaxError) {
    return privateJson({ error: "Invalid JSON request body." }, { status: 400 });
  }
  const code = getPrismaErrorCode(err);
  const errName = err instanceof Error ? err.name : "UNKNOWN_ERROR";
  console.error(`${scope} failed:`, code ? `${errName}:${code}` : errName);

  if (code === "P2025") {
    return privateJson({ error: "Record not found." }, { status: 404 });
  }
  if (code === "P2002") {
    return privateJson({ error: "A matching record already exists." }, { status: 409 });
  }
  if (code === "P2003") {
    return privateJson({ error: "Referenced record does not exist." }, { status: 400 });
  }

  return privateJson({ error: fallback }, { status: 500 });
}
