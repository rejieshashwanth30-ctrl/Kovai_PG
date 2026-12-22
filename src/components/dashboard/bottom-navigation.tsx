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
import { formatBadgeCount } from "@/lib/notifications";
import { cn } from "@/lib/utils";

interface BottomNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDENT_ITEMS: BottomNavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Search },
  { href: "/student/saved", label: "Saved", icon: Heart },
  { href: "/student/enquiries", label: "Enquiries", icon: MessageSquare },
  { href: "/student/profile", label: "Profile", icon: User },
];

const OWNER_ITEMS: BottomNavItem[] = [
  { href: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/owner/properties", label: "Properties", icon: Building2 },
  { href: "/owner/enquiries", label: "Enquiries", icon: MessageSquare },
  { href: "/owner/profile", label: "Profile", icon: User },
];

export function BottomNavigation({ variant = "student" }: { variant?: "student" | "owner" }) {
  const pathname = usePathname();
  const { unreadEnquiryCount } = useMarketplace();
  const items = variant === "owner" ? OWNER_ITEMS : STUDENT_ITEMS;

  return (
    <nav
      aria-label={variant === "owner" ? "Owner mobile navigation" : "Student mobile navigation"}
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
          const active =
            item.href === "/"
              ? pathname === "/"
              : item.href === "/owner"
                ? pathname === "/owner"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const showEnquiryBadge =
            item.href === "/owner/enquiries" || item.href === "/student/enquiries";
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
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
