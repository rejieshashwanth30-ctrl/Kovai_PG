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

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { properties, reports } = useMarketplace();
  const pendingVerifications = properties.filter(
    (p) => p.verificationStatus === "pending" || p.verificationStatus === "changes_requested"
  ).length;
  const openReports = reports.filter((r) => r.status === "open" || r.status === "investigating").length;

  const navItems: SidebarNavItem[] = [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/admin/properties", label: "Properties", icon: <Building2 className="h-4 w-4" /> },
    { href: "/admin/owners", label: "Owners", icon: <UserCheck className="h-4 w-4" /> },
    { href: "/admin/students", label: "Students", icon: <GraduationCap className="h-4 w-4" /> },
    { href: "/admin/enquiries", label: "Enquiries", icon: <MessageSquare className="h-4 w-4" /> },
    {
      href: "/admin/verification",
      label: "Verification",
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: pendingVerifications,
    },
    {
      href: "/admin/reports",
      label: "Reports",
      icon: <Flag className="h-4 w-4" />,
      badge: openReports,
    },
    { href: "/admin/messages", label: "Messages", icon: <Mail className="h-4 w-4" /> },
    { href: "/admin/locations", label: "Locations", icon: <MapPin className="h-4 w-4" /> },
    { href: "/admin/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { href: "/admin/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell role="admin" portalLabel="Admin" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
