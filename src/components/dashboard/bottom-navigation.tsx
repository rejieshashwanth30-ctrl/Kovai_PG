"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Search,
  Heart,
  MessageSquare,
  User,
  LayoutDashboard,
  Building2,
} from "lucide-react";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { formatBadgeCount } from "@/lib/notifications";
import { cn } from "@/lib/utils";

interface BottomNavItem {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MARKETPLACE_ITEMS: BottomNavItem[] = [
  { href: "/", labelKey: "bottomNav.home", icon: Home },
  { href: "/explore", labelKey: "bottomNav.explore", icon: Search },
  { href: "/saved", labelKey: "bottomNav.saved", icon: Heart },
  { href: "/enquiries", labelKey: "bottomNav.enquiries", icon: MessageSquare },
  { href: "/profile", labelKey: "bottomNav.profile", icon: User },
];

const STUDENT_ITEMS: BottomNavItem[] = [
  { href: "/", labelKey: "bottomNav.home", icon: Home },
  { href: "/explore", labelKey: "bottomNav.explore", icon: Search },
  { href: "/student/saved", labelKey: "bottomNav.saved", icon: Heart },
  { href: "/student/enquiries", labelKey: "bottomNav.enquiries", icon: MessageSquare },
  { href: "/student/profile", labelKey: "bottomNav.profile", icon: User },
];

const OWNER_ITEMS: BottomNavItem[] = [
  { href: "/owner/dashboard", labelKey: "bottomNav.dashboard", icon: LayoutDashboard },
  { href: "/owner/properties", labelKey: "bottomNav.properties", icon: Building2 },
  { href: "/owner/enquiries", labelKey: "bottomNav.enquiries", icon: MessageSquare },
  { href: "/owner/profile", labelKey: "bottomNav.profile", icon: User },
];

function isItemActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/owner") return pathname === "/owner";
  if (href === "/saved") {
    return pathname === "/saved" || pathname.startsWith("/student/saved");
  }
  if (href === "/enquiries") {
    return (
      pathname === "/enquiries" ||
      pathname.startsWith("/student/enquiries") ||
      pathname.startsWith("/owner/enquiries")
    );
  }
  if (href === "/profile") {
    return (
      pathname === "/profile" ||
      pathname.startsWith("/student/profile") ||
      pathname.startsWith("/owner/profile") ||
      pathname.startsWith("/owners/")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNavigation({
  variant = "marketplace",
}: {
  variant?: "marketplace" | "student" | "owner";
}) {
  const pathname = usePathname();
  const { unreadEnquiryCount } = useMarketplace();
  const { t } = useLanguage();
  const items =
    variant === "owner"
      ? OWNER_ITEMS
      : variant === "student"
        ? STUDENT_ITEMS
        : MARKETPLACE_ITEMS;

  return (
    <nav
      aria-label={
        variant === "owner"
          ? "Owner mobile navigation"
          : variant === "student"
            ? "Student mobile navigation"
            : "Marketplace mobile navigation"
      }
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <ul
        className={cn(
          "grid h-16",
          items.length === 5 ? "grid-cols-5" : "grid-cols-4"
        )}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item.href, pathname);
          const showEnquiryBadge =
            item.href === "/enquiries" ||
            item.href === "/owner/enquiries" ||
            item.href === "/student/enquiries";
          const badgeText = showEnquiryBadge ? formatBadgeCount(unreadEnquiryCount) : null;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="relative inline-flex">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {badgeText && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold leading-none text-white ring-2 ring-background tabular-nums"
                    >
                      {badgeText}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full px-0.5">{t(item.labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
