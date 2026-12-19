"use client";

import {
  LayoutDashboard,
  Heart,
  MessageSquare,
  History,
  SlidersHorizontal,
  Bell,
  User,
} from "lucide-react";
import { DashboardShell, type SidebarNavItem } from "@/components/dashboard/dashboard-shell";
import { useMarketplace } from "@/context/marketplace-context";

export function StudentShell({ children }: { children: React.ReactNode }) {
  const { savedIds, notifications, enquiries, currentStudent } = useMarketplace();
  const unread = notifications.filter((n) => n.role === "student" && !n.read).length;
  const myEnquiries = enquiries.filter((e) => e.studentId === currentStudent.id).length;

  const navItems: SidebarNavItem[] = [
    { href: "/student/dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/student/saved", label: "Saved PGs", icon: <Heart className="h-4 w-4" />, badge: savedIds.length },
    { href: "/student/enquiries", label: "My Enquiries", icon: <MessageSquare className="h-4 w-4" />, badge: myEnquiries },
    { href: "/student/recently-viewed", label: "Recently Viewed", icon: <History className="h-4 w-4" /> },
    { href: "/student/notifications", label: "Notifications", icon: <Bell className="h-4 w-4" />, badge: unread },
    { href: "/student/preferences", label: "Preferences", icon: <SlidersHorizontal className="h-4 w-4" /> },
    { href: "/student/profile", label: "Profile", icon: <User className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell role="student" portalLabel="Student" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
