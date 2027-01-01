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
  Pencil,
  User,
  ShieldCheck,
} from "lucide-react";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { UiLanguageSwitcher } from "@/components/layout/ui-language-switcher";
import { MobileLanguagesLinks } from "@/components/layout/languages-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { buttonStyles, Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

const PUBLIC_NAV_LINKS = [
  { href: "/explore", labelKey: "nav.explore" },
  { href: "/how-it-works", labelKey: "nav.howItWorks" },
  { href: "/features", labelKey: "nav.features" },
  { href: "/about", labelKey: "nav.aboutUs" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, savedIds, logout } = useMarketplace();
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ownerPromptOpen, setOwnerPromptOpen] = useState(false);

  const isOwner = session.isAuthenticated && session.role === "owner";
  const isStudent = session.isAuthenticated && session.role === "student";
  const isAdmin = session.isAuthenticated && session.role === "admin";

  function handleListYourPG() {
    setMobileOpen(false);
    if (!session.isAuthenticated) {
      router.push("/owner/login");
      return;
    }
    if (isOwner) {
      router.push("/owner/properties/new");
      return;
    }
    if (isStudent) {
      setOwnerPromptOpen(true);
      return;
    }
    router.push("/owner/login");
  }

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl lg:max-w-[1140px] items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-3 lg:gap-6 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <KovaiPGLogo href="/" size="md" priority />
              <UiLanguageSwitcher />
            </div>
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0">
              {PUBLIC_NAV_LINKS.map((link) => {
                const active =
                  pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "rounded-lg px-2.5 lg:px-3 py-2 text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap",
                      active
                        ? "text-primary bg-primary-subtle"
                        : "text-secondary-text hover:text-foreground hover:bg-muted"
                    )}
                  >
                    {t(link.labelKey)}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Desktop actions — OLX-style unified marketplace */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {session.isAuthenticated ? (
              <>
                {(isStudent || isOwner) && (
                  <>
                    <NotificationBell />
                    <Link
                      href={isOwner ? "/saved" : "/student/saved"}
                      className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary-text hover:bg-muted hover:text-foreground transition-colors"
                      aria-label={`Saved properties (${savedIds.length})`}
                      title="Saved PGs"
                    >
                      <Heart className="h-4 w-4" aria-hidden="true" />
                      {savedIds.length > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
                          {savedIds.length}
                        </span>
                      )}
                    </Link>
                  </>
                )}

                {isAdmin ? (
                  <Link
                    href="/admin"
                    className={buttonStyles("outline", "sm", "gap-1.5 h-9 px-3 text-sm whitespace-nowrap")}
                  >
                    <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{t("nav.admin")}</span>
                  </Link>
                ) : (
                  <Link
                    href="/profile"
                    className={buttonStyles("outline", "sm", "gap-1.5 h-9 px-3 text-sm whitespace-nowrap")}
                  >
                    <User className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{t("nav.profile")}</span>
                  </Link>
                )}

                {/* Owner-only subtle pencil/add-listing control */}
                {isOwner && (
                  <Link
                    href="/owner/properties/new"
                    aria-label={t("nav.listYourPg")}
                    title={t("nav.listYourPg")}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-hover transition-colors"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    window.location.assign("/");
                  }}
                  aria-label={t("nav.logout")}
                  title={t("nav.logout")}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary-text hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>

                {isStudent && (
                  <Button size="md" className="whitespace-nowrap" onClick={handleListYourPG}>
                    {t("nav.listYourPg")}
                  </Button>
                )}
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonStyles("ghost", "md", "text-foreground font-medium whitespace-nowrap")}
                >
                  {t("nav.login")}
                </Link>
                <Button size="md" className="whitespace-nowrap" onClick={handleListYourPG}>
                  {t("nav.listYourPg")}
                </Button>
              </>
            )}
          </div>

          {/* Mobile compact actions */}
          <div className="flex md:hidden items-center gap-0.5 sm:gap-1 shrink-0">
            {(isStudent || isOwner) && <NotificationBell />}
            {isOwner && (
              <Link
                href="/owner/properties/new"
                aria-label={t("nav.listYourPg")}
                title={t("nav.listYourPg")}
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-hover"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            <Link
              href="/explore"
              aria-label={t("nav.searchPgs")}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-foreground hover:bg-muted"
            >
              <Search className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-foreground hover:bg-muted cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu — clean unified navigation */}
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
                  {t(link.labelKey)}
                </Link>
              ))}
              <MobileLanguagesLinks onSelect={() => setMobileOpen(false)} />
              {session.isAuthenticated && (
                <>
                  <div className="my-2 border-t border-border" />
                  {isAdmin ? (
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-sm font-medium text-primary hover:bg-primary-subtle"
                    >
                      {t("nav.adminDashboard")}
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/profile"
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                      >
                        {t("nav.myProfile")}
                      </Link>
                      <Link
                        href={isOwner ? "/saved" : "/student/saved"}
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                      >
                        {t("nav.savedPgs")}{savedIds.length > 0 ? ` (${savedIds.length})` : ""}
                      </Link>
                      <Link
                        href={isOwner ? "/owner/dashboard" : "/student/dashboard"}
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg px-3 py-2.5 text-sm font-medium text-primary hover:bg-primary-subtle"
                      >
                        {isOwner ? t("nav.ownerDashboard") : t("nav.dashboard")}
                      </Link>
                    </>
                  )}
                </>
              )}
            </nav>

            <div className="mt-4 flex flex-col gap-2">
              {session.isAuthenticated ? (
                <>
                  {isOwner && (
                    <Link
                      href="/owner/properties/new"
                      onClick={() => setMobileOpen(false)}
                      className={buttonStyles("primary", "lg", "w-full gap-1.5")}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      {t("nav.addListing")}
                    </Link>
                  )}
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
                    {t("nav.logout")} ({session.name.split(" ")[0]})
                  </Button>
                  {isStudent && (
                    <Button size="lg" className="w-full" onClick={handleListYourPG}>
                      {t("nav.listYourPg")}
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className={buttonStyles("outline", "lg", "w-full")}
                  >
                    {t("nav.login")}
                  </Link>
                  <Button size="lg" className="w-full" onClick={handleListYourPG}>
                    {t("nav.listYourPg")}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Confirmation modal when an authenticated Student clicks "List Your PG" */}
      <Modal
        open={ownerPromptOpen}
        onClose={() => setOwnerPromptOpen(false)}
        title={t("ownerPrompt.title")}
        description={t("ownerPrompt.subtitle")}
      >
        <div className="space-y-3 pt-1">
          <p className="text-sm text-secondary-text">
            {t("ownerPrompt.body")}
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
              {t("ownerPrompt.continueAsOwner")}
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setOwnerPromptOpen(false);
                router.push("/owner/register");
              }}
            >
              {t("ownerPrompt.createOwnerAccount")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
