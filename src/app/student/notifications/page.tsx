"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarketplace } from "@/context/marketplace-context";
import { cn, formatRelativeTime } from "@/lib/utils";

export default function StudentNotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useMarketplace();
  const list = notifications.filter((n) => n.role === "student");
  const unread = list.filter((n) => !n.read).length;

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
          {unread > 0 && (
            <Button variant="outline" size="sm" onClick={() => markAllNotificationsRead("student")}>
              Mark all read ({unread})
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
          <div className="divide-y divide-border rounded-xl border border-border bg-card overflow-hidden">
            {list.map((item) => (
              <div
                key={item.id}
                onClick={() => markNotificationRead(item.id)}
                className={cn(
                  "flex items-start justify-between gap-4 p-4 transition-colors",
                  item.read ? "bg-background" : "bg-primary-subtle/40"
                )}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {!item.read && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  </div>
                  <p className="text-xs text-secondary-text">{item.description}</p>
                  {item.href && (
                    <Link href={item.href} className="inline-block pt-1 text-xs font-semibold text-primary hover:underline">
                      View details
                    </Link>
                  )}
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
