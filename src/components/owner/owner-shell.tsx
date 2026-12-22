"use client";

import Link from "next/link";
import {
  LayoutDashboard,
  Building2,
  PlusCircle,
  BedDouble,
  MessageSquare,
  BarChart3,
  User,
  Settings,
  AlertCircle,
  LogOut,
  Mail,
} from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { Button, buttonStyles } from "@/components/ui/button";
import { DashboardShell, type SidebarNavItem } from "@/components/dashboard/dashboard-shell";
import { useMarketplace } from "@/context/marketplace-context";

export function OwnerShell({ children }: { children: React.ReactNode }) {
  const {
    currentOwner,
    ownerAccountState,
    enquiries,
    session,
    isHydrated,
    logout,
    refreshSession,
  } = useMarketplace();

  const currentOwnerId = currentOwner.id;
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

  // Block Owner users whose Neon Owner record is missing, suspended, or failed verification.
  // Never silently auto-create an Owner record client-side.
  if (
    isHydrated &&
    session.isAuthenticated &&
    session.role === "owner" &&
    (ownerAccountState === "not_provisioned" ||
      ownerAccountState === "suspended" ||
      ownerAccountState === "error")
  ) {
    const title =
      ownerAccountState === "suspended"
        ? "Owner account suspended"
        : ownerAccountState === "error"
          ? "Unable to load Owner account"
          : "Owner account not provisioned";
    const message =
      ownerAccountState === "suspended"
        ? "This owner account is currently suspended. Please contact Kovai PG administration."
        : ownerAccountState === "error"
          ? "We could not verify your Owner profile right now. Please try again."
          : "Your Owner account is not fully provisioned. Please contact Kovai PG administration.";

    return (
      <div className="min-h-screen flex flex-col bg-surface">
        <div className="border-b border-border bg-background px-4 py-4">
          <div className="mx-auto max-w-5xl flex items-center justify-between">
            <KovaiPGLogo href="/" size="sm" />
            <Link href="/" className="text-xs font-medium text-secondary-text hover:text-foreground">
              Back to Home
            </Link>
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-8 text-center space-y-5 shadow-[var(--shadow-subtle)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-warning-border bg-warning-subtle text-warning">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold text-foreground">{title}</h1>
              <p className="text-sm text-muted-foreground">{message}</p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              {ownerAccountState === "error" ? (
                <Button size="lg" className="w-full" onClick={() => void refreshSession()}>
                  Retry
                </Button>
              ) : (
                <Link href="/contact" className={buttonStyles("primary", "lg", "w-full gap-1.5")}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Contact Kovai PG Administration
                </Link>
              )}
              <Button
                variant="outline"
                size="md"
                className="w-full gap-1.5"
                onClick={async () => {
                  await logout();
                  window.location.assign("/owner/login");
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell role="owner" portalLabel="Owner" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
