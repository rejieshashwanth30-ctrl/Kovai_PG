"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogOut, ArrowUpRight, Lock } from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { buttonStyles } from "@/components/ui/button";
import { BottomNavigation } from "./bottom-navigation";
import { AdminInstallButton, clearAdminPwaCaches } from "@/components/admin/admin-pwa-manager";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { formatBadgeCount } from "@/lib/notifications";
import { useMarketplace } from "@/context/marketplace-context";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/domain";

export interface SidebarNavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface DashboardShellProps {
  role: UserRole;
  portalLabel: string;
  navItems: SidebarNavItem[];
  children: React.ReactNode;
}

export function DashboardShell({
  role,
  portalLabel,
  navItems,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const { session, isHydrated, logout } = useMarketplace();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isActive = (href: string) => {
    if (
      href === "/student" ||
      href === "/student/dashboard" ||
      href === "/owner" ||
      href === "/owner/dashboard" ||
      href === "/admin"
    ) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Enforce strict role separation on private portals (UI gate backed by server auth & proxy)
  const logoutTarget =
    role === "admin" ? "/admin/login" : role === "owner" ? "/owner/login" : "/";
  const logoHref = role === "admin" ? "/admin" : "/";
  const isAuthorized =
    session.isAuthenticated &&
    (session.role === role || (role !== "admin" && session.role === "admin"));

  async function handleSignOut() {
    if (role === "admin") {
      await clearAdminPwaCaches();
    }
    await logout();
    window.location.assign(logoutTarget);
  }

  if (isHydrated && !isAuthorized) {
    const loginHref =
      role === "admin" ? "/admin/login" : role === "owner" ? "/owner/login" : "/login";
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
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 sm:p-8 text-center space-y-5 shadow-[var(--shadow-subtle)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface text-primary">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold text-foreground">
                {portalLabel} access required
              </h1>
              <p className="text-sm text-muted-foreground">
                {session.isAuthenticated
                  ? `You are currently signed in as ${session.role.toUpperCase()}. Switch to an authorized ${role} account to access this area.`
                  : `Please sign in with your ${portalLabel.toLowerCase()} account to continue.`}
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link href={loginHref} className={buttonStyles("primary", "lg", "w-full")}>
                Go to {role === "admin" ? "Admin Login" : role === "owner" ? "Owner Login" : "Login"}
              </Link>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Authorization is enforced server-side via Supabase Auth &amp; Next.js Proxy.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col border-r border-border bg-background sticky top-0 h-screen">
        <div className="flex h-16 items-center justify-between gap-3 border-b border-border bg-background px-5">
          <KovaiPGLogo href={logoHref} size="sm" priority />
          {(role === "owner" || role === "student") && <NotificationBell align="left" />}
        </div>
        <div className="px-5 pt-3 pb-1">
          <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
            {portalLabel === "Owner" ? "Owner Dashboard" : portalLabel}
          </span>
        </div>

        <nav aria-label={`${portalLabel} navigation`} className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary-subtle text-primary"
                    : "text-secondary-text hover:bg-muted hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {formatBadgeCount(item.badge) && (
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums",
                      active ? "bg-primary text-white" : "bg-primary-subtle text-primary"
                    )}
                  >
                    {formatBadgeCount(item.badge)}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-1.5">
          {role === "admin" && (
            <AdminInstallButton className="w-full justify-start gap-2 text-xs" />
          )}
          <Link
            href="/explore"
            className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-secondary-text hover:bg-muted hover:text-foreground"
          >
            <span>Public Marketplace</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-secondary-text hover:bg-muted hover:text-danger cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-border bg-background px-4 pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex items-center gap-2.5">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <KovaiPGLogo href={logoHref} size="sm" priority />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {(role === "owner" || role === "student") && <NotificationBell />}
          {role === "admin" && <AdminInstallButton compact className="h-8 px-2" />}
          <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary-text shrink-0 whitespace-nowrap">
            {portalLabel === "Owner" ? (
              <>
                Owner<span className="hidden min-[400px]:inline"> Dashboard</span>
              </>
            ) : (
              portalLabel
            )}
          </span>
          <button
            type="button"
            aria-label="Sign out"
            onClick={() => void handleSignOut()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary-text hover:bg-muted hover:text-danger cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Admin Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/45" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 flex w-64 flex-col bg-background h-full border-r border-border pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <span className="text-sm font-semibold">{portalLabel} Menu</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex min-h-[40px] items-center justify-between rounded-lg px-3 py-2 text-sm font-medium",
                    isActive(item.href)
                      ? "bg-primary-subtle text-primary"
                      : "text-secondary-text hover:bg-muted hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {formatBadgeCount(item.badge) && (
                    <span className="rounded bg-primary-subtle text-primary px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                      {formatBadgeCount(item.badge)}
                    </span>
                  )}
                </Link>
              ))}
            </nav>
            <div className="border-t border-border p-3 space-y-1.5">
              {role === "admin" && (
                <AdminInstallButton className="w-full justify-start gap-2 text-xs" />
              )}
              <Link
                href="/explore"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-secondary-text hover:bg-muted hover:text-foreground"
              >
                <span>Public Marketplace</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  void handleSignOut();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-secondary-text hover:bg-muted hover:text-danger cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={cn(
          "flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 max-w-6xl w-full mx-auto",
          role !== "admin" ? "pb-24 md:pb-10" : "pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
        )}
      >
        {children}
      </main>

      {role === "student" && <BottomNavigation variant="student" />}
      {role === "owner" && <BottomNavigation variant="owner" />}
    </div>
  );
}
