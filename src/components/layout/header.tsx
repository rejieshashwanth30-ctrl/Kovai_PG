"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  Heart,
  Search,
  LogOut,
  LayoutDashboard,
  Building2,
  ShieldCheck,
} from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { buttonStyles, Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useMarketplace } from "@/context/marketplace-context";
import { cn } from "@/lib/utils";

const PUBLIC_NAV_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/features", label: "Features" },
  { href: "/about", label: "About Us" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, savedIds, logout } = useMarketplace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ownerPromptOpen, setOwnerPromptOpen] = useState(false);

  const dashboardHref =
    session.role === "admin"
      ? "/admin"
      : session.role === "owner"
        ? "/owner/dashboard"
        : "/student/dashboard";

  function handleListYourPG() {
    setMobileOpen(false);
    if (!session.isAuthenticated) {
      router.push("/owner/login");
      return;
    }
    if (session.role === "owner") {
      router.push("/owner/properties/new");
      return;
    }
    if (session.role === "student") {
      setOwnerPromptOpen(true);
      return;
    }
    // Admin inspecting flow
    router.push("/owner/login");
  }

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8 min-w-0">
            <KovaiPGLogo href="/" size="md" priority />
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {PUBLIC_NAV_LINKS.map((link) => {
                const active =
                  pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap",
                      active
                        ? "text-primary bg-primary-subtle"
                        : "text-secondary-text hover:text-foreground hover:bg-muted"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Desktop actions */}
          <div className="hidden md:flex items-center gap-2.5">
            {session.isAuthenticated ? (
              <>
                {session.role === "student" && (
                  <Link
                    href="/student/saved"
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary-text hover:bg-muted hover:text-foreground transition-colors"
                    aria-label={`Saved properties (${savedIds.length})`}
                  >
                    <Heart className="h-4 w-4" />
                    {savedIds.length > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
                        {savedIds.length}
                      </span>
                    )}
                  </Link>
                )}
                <Link
                  href={dashboardHref}
                  className={buttonStyles("outline", "sm", "gap-1.5 h-9 px-3 text-sm")}
                >
                  {session.role === "admin" ? (
                    <ShieldCheck className="h-4 w-4 text-primary" />
                  ) : session.role === "owner" ? (
                    <Building2 className="h-4 w-4 text-primary" />
                  ) : (
                    <LayoutDashboard className="h-4 w-4 text-primary" />
                  )}
                  <span>
                    {session.role === "admin"
                      ? "Admin"
                      : session.role === "owner"
                        ? "Owner Dashboard"
                        : "Dashboard"}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    window.location.assign("/");
                  }}
                  aria-label="Log out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary-text hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className={buttonStyles("ghost", "md", "text-foreground font-medium")}
              >
                Login
              </Link>
            )}

            <Button size="md" onClick={handleListYourPG}>
              List Your PG
            </Button>
          </div>

          {/* Mobile compact actions: [Logo]   [Search] [Menu] */}
          <div className="flex md:hidden items-center gap-1">
            <Link
              href="/explore"
              aria-label="Search PGs"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground hover:bg-muted"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground hover:bg-muted cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu — clean public navigation only */}
        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-background px-4 pb-5 pt-3 animate-fade-in">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {PUBLIC_NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-base font-medium",
                    pathname === link.href
                      ? "bg-primary-subtle text-primary"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  {link.label}
                </Link>
              ))}
              {session.isAuthenticated && (
                <>
                  <div className="my-2 border-t border-border" />
                  <Link
                    href={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-primary hover:bg-primary-subtle"
                  >
                    Go to Dashboard
                  </Link>
                </>
              )}
            </nav>

            <div className="mt-4 flex flex-col gap-2">
              {session.isAuthenticated ? (
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={async () => {
                    setMobileOpen(false);
                    await logout();
                    window.location.assign("/");
                  }}
                >
                  Log out ({session.name.split(" ")[0]})
                </Button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className={buttonStyles("outline", "lg", "w-full")}
                >
                  Login
                </Link>
              )}
              <Button size="lg" className="w-full" onClick={handleListYourPG}>
                List Your PG
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Confirmation modal when an authenticated Student clicks "List Your PG" */}
      <Modal
        open={ownerPromptOpen}
        onClose={() => setOwnerPromptOpen(false)}
        title="Want to list a property?"
        description="You are currently signed in with a Student account. Owner listings require an Owner account."
      >
        <div className="space-y-3 pt-1">
          <p className="text-sm text-secondary-text">
            Switch to Owner Login if you already manage a PG on Kovai PG, or create a separate Owner Account to submit your property for verification.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setOwnerPromptOpen(false);
                router.push("/owner/login");
              }}
            >
              Continue as an owner
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setOwnerPromptOpen(false);
                router.push("/owner/register");
              }}
            >
              Create Owner Account
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
