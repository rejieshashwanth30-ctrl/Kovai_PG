"use client";

import {
  LayoutDashboard,
  Building2,
  PlusCircle,
  BedDouble,
  MessageSquare,
  BarChart3,
  User,
  Settings,
} from "lucide-react";
import { DashboardShell, type SidebarNavItem } from "@/components/dashboard/dashboard-shell";
import { useMarketplace } from "@/context/marketplace-context";

export function OwnerShell({ children }: { children: React.ReactNode }) {
  const { owners, enquiries } = useMarketplace();
  const currentOwnerId = owners[0]?.id ?? "own-01";
  const newEnquiries = enquiries.filter((e) => e.ownerId === currentOwnerId && e.status === "sent").length;

  const navItems: SidebarNavItem[] = [
    { href: "/owner/dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/owner/properties", label: "My Properties", icon: <Building2 className="h-4 w-4" /> },
    { href: "/owner/properties/new", label: "Add Property", icon: <PlusCircle className="h-4 w-4" /> },
    { href: "/owner/availability", label: "Availability", icon: <BedDouble className="h-4 w-4" /> },
    { href: "/owner/enquiries", label: "Enquiries", icon: <MessageSquare className="h-4 w-4" />, badge: newEnquiries },
    { href: "/owner/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { href: "/owner/profile", label: "Owner Profile", icon: <User className="h-4 w-4" /> },
    { href: "/owner/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell role="owner" portalLabel="Owner" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
