"use client";

import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { isSafeInternalHref } from "@/lib/notifications";
import { cn, formatRelativeTime } from "@/lib/utils";

export default function StudentNotificationsPage() {
  const router = useRouter();
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useMarketplace();
  const list = notifications.filter((n) => n.role === "student");

  return (
    <StudentShell>
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Notifications</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Updates on your enquiries and saved Coimbatore PGs.
            </p>
          </div>
          {unreadNotificationCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void markAllNotificationsRead("student")}
            >
              Mark all read ({unreadNotificationCount})
            </Button>
          )}
        </header>

        {list.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications"
            description="You're all caught up. Updates on enquiries and saved PGs will appear here."
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)] overflow-hidden">
            {list.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  if (!item.read) await markNotificationRead(item.id);
                  if (isSafeInternalHref(item.href)) {
                    router.push(item.href);
                  }
                }}
                className={cn(
                  "flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-surface cursor-pointer",
                  item.read ? "bg-background" : "bg-primary-subtle/40"
                )}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {!item.read && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                    <p className={cn("text-sm text-foreground", item.read ? "font-medium" : "font-semibold")}>
                      {item.title}
                    </p>
                  </div>
                  <p className="text-xs text-secondary-text">{item.description}</p>
                  {isSafeInternalHref(item.href) && (
                    <span className="inline-block pt-1 text-xs font-semibold text-primary">
                      View details →
                    </span>
                  )}
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
