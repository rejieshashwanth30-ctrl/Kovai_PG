"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { useMarketplace } from "@/context/marketplace-context";
import { formatBadgeCount, isSafeInternalHref } from "@/lib/notifications";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { NotificationItem } from "@/types/domain";

interface NotificationBellProps {
  className?: string;
  align?: "left" | "right";
}

export function NotificationBell({ className, align = "right" }: NotificationBellProps) {
  const router = useRouter();
  const {
    session,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    refreshNotifications,
  } = useMarketplace();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  // Only show for authenticated Student & Owner accounts
  if (!session.isAuthenticated || (session.role !== "student" && session.role !== "owner")) {
    return null;
  }

  const badgeText = formatBadgeCount(unreadNotificationCount);
  const viewAllHref = session.role === "owner" ? "/owner/enquiries" : "/student/notifications";
  const viewAllLabel = session.role === "owner" ? "Open Enquiries" : "View all notifications";

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      // Refresh latest items without auto-marking them read
      void refreshNotifications();
    }
  }

  async function handleSelect(item: NotificationItem) {
    setOpen(false);
    if (!item.read) {
      await markNotificationRead(item.id);
    }
    if (isSafeInternalHref(item.href)) {
      router.push(item.href);
    }
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          unreadNotificationCount > 0
            ? `Notifications (${unreadNotificationCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="menu"
        title="Notifications"
        className="relative inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-secondary-text transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {badgeText && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-background tabular-nums"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Notifications"
          className={cn(
            "fixed sm:absolute top-14 sm:top-[calc(100%+8px)] z-50 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm overflow-hidden rounded-xl border border-border bg-background shadow-[0_16px_40px_rgb(15_23_42/0.14)] animate-fade-in",
            align === "left"
              ? "left-3 sm:left-0 sm:right-auto"
              : "right-3 sm:right-0 sm:left-auto"
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-semibold text-foreground">Notifications</p>
              {badgeText && (
                <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                  {badgeText} unread
                </span>
              )}
            </div>
            {unreadNotificationCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead(session.role)}
                className="inline-flex items-center gap-1 py-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer shrink-0"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-foreground">No notifications yet</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                You&apos;re all caught up.
              </p>
            </div>
          ) : (
            <ul className="max-h-[min(60vh,22rem)] divide-y divide-border overflow-y-auto">
              {notifications.slice(0, 12).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleSelect(item)}
                    className={cn(
                      "flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-surface cursor-pointer",
                      !item.read && "bg-primary-subtle/35"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        item.read ? "bg-transparent" : "bg-primary"
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-start justify-between gap-2">
                        <span
                          className={cn(
                            "text-xs leading-snug text-foreground",
                            item.read ? "font-medium" : "font-semibold"
                          )}
                        >
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </span>
                      <span className="block text-xs leading-relaxed text-secondary-text line-clamp-2">
                        {item.description}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-border bg-surface/50 px-4 py-2.5 text-center">
            <Link
              href={viewAllHref}
              onClick={() => setOpen(false)}
              className="inline-block py-1 text-xs font-semibold text-primary hover:underline"
            >
              {viewAllLabel}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
