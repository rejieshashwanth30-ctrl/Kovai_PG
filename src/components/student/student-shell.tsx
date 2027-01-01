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
import { useLanguage } from "@/context/language-context";

export function StudentShell({ children }: { children: React.ReactNode }) {
  const { savedIds, unreadNotificationCount, unreadEnquiryCount } = useMarketplace();
  const { t } = useLanguage();

  const navItems: SidebarNavItem[] = [
    { href: "/student/dashboard", label: t("bottomNav.dashboard"), icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/student/saved", label: t("nav.savedPgs"), icon: <Heart className="h-4 w-4" />, badge: savedIds.length },
    { href: "/student/enquiries", label: t("bottomNav.enquiries"), icon: <MessageSquare className="h-4 w-4" />, badge: unreadEnquiryCount },
    { href: "/student/recently-viewed", label: "Recently Viewed", icon: <History className="h-4 w-4" /> },
    { href: "/student/notifications", label: t("owner.notifications"), icon: <Bell className="h-4 w-4" />, badge: unreadNotificationCount },
    { href: "/student/preferences", label: t("student.preferencesTitle"), icon: <SlidersHorizontal className="h-4 w-4" /> },
    { href: "/student/profile", label: t("bottomNav.profile"), icon: <User className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell role="student" portalLabel="Student" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
