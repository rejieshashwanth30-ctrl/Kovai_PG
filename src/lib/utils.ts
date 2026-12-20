import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats an ISO timestamp against the real current time.
 * Rules: < 1h -> minutes / just now, < 24h -> X hours ago, 1 day -> yesterday, 2+ days -> X days ago.
 */
export function formatRelativeTime(isoDate: string): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  if (!Number.isFinite(then)) return "Unknown";
  const diffMs = Math.max(0, now - then);
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

export function isAvailabilityStale(isoDate: string, thresholdDays = 14): boolean {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  if (!Number.isFinite(then)) return true;
  const days = (now - then) / (1000 * 60 * 60 * 24);
  return days >= thresholdDays;
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function buildWhatsAppEnquiryUrl(options: {
  whatsappRef?: string;
  propertyName: string;
  roomLabel?: string;
  area: string;
}): string {
  const target = (options.whatsappRef ?? "").replace(/\D/g, "") || "919840000000";
  const normalizedTarget = target.length === 10 ? `91${target}` : target;
  const roomPart = options.roomLabel ? `the ${options.roomLabel} room` : "a room";
  const message = `Hi, I found your property "${options.propertyName}" (${options.area}) on Kovai PG. I am interested in ${roomPart}. Is it currently available?`;
  return `https://wa.me/${normalizedTarget}?text=${encodeURIComponent(message)}`;
}

export function maskPhoneNumber(lastDigits = "412"): string {
  return `+91 ••••• ••${lastDigits}`;
}
