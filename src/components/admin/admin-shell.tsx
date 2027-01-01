"use client";

import {
  LayoutDashboard,
  Building2,
  UserCheck,
  GraduationCap,
  MessageSquare,
  ShieldCheck,
  Flag,
  Mail,
  MapPin,
  BarChart3,
  Settings,
} from "lucide-react";
import { DashboardShell, type SidebarNavItem } from "@/components/dashboard/dashboard-shell";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { properties, reports } = useMarketplace();
  const { t } = useLanguage();
  const pendingVerifications = properties.filter(
    (p) => p.verificationStatus === "pending" || p.verificationStatus === "changes_requested"
  ).length;
  const openReports = reports.filter((r) => r.status === "open" || r.status === "investigating").length;

  const navItems: SidebarNavItem[] = [
    { href: "/admin", label: t("admin.dashboard"), icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/admin/properties", label: t("admin.properties"), icon: <Building2 className="h-4 w-4" /> },
    { href: "/admin/owners", label: t("admin.owners"), icon: <UserCheck className="h-4 w-4" /> },
    { href: "/admin/students", label: t("admin.students"), icon: <GraduationCap className="h-4 w-4" /> },
    { href: "/admin/enquiries", label: t("admin.enquiries"), icon: <MessageSquare className="h-4 w-4" /> },
    {
      href: "/admin/verification",
      label: t("admin.verification"),
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: pendingVerifications,
    },
    {
      href: "/admin/reports",
      label: t("admin.reports"),
      icon: <Flag className="h-4 w-4" />,
      badge: openReports,
    },
    { href: "/admin/messages", label: t("admin.messages"), icon: <Mail className="h-4 w-4" /> },
    { href: "/admin/locations", label: t("admin.locations"), icon: <MapPin className="h-4 w-4" /> },
    { href: "/admin/analytics", label: t("admin.analytics"), icon: <BarChart3 className="h-4 w-4" /> },
    { href: "/admin/settings", label: t("admin.settings"), icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell role="admin" portalLabel="Admin" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
