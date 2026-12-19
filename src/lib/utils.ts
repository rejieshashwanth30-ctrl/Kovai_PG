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

export function formatRelativeTime(isoDate: string): string {
  const now = new Date("2026-12-19T20:35:00+05:30").getTime();
  const then = new Date(isoDate).getTime();
  const diffMs = Math.max(0, now - then);
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 2) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
  const months = Math.floor(days / 30);
  return `${months} ${months === 1 ? "month" : "months"} ago`;
}

export function isAvailabilityStale(isoDate: string, thresholdDays = 14): boolean {
  const now = new Date("2026-12-19T20:35:00+05:30").getTime();
  const then = new Date(isoDate).getTime();
  const days = (now - then) / (1000 * 60 * 60 * 24);
  return days >= thresholdDays;
}

export function formatShortDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-IN", {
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
  // Never expose real phone numbers directly in UI; in production this endpoint resolves via server-side signed redirect.
  const target = options.whatsappRef ?? "919840000000";
  const roomPart = options.roomLabel ? `the ${options.roomLabel} room` : "a room";
  const message = `Hi, I found your property "${options.propertyName}" (${options.area}) on Kovai PG. I am interested in ${roomPart}. Is it currently available?`;
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function maskPhoneNumber(lastDigits = "412"): string {
  return `+91 ••••• ••${lastDigits}`;
}
