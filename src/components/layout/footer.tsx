"use client";

import Link from "next/link";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";
import { useLanguage } from "@/context/language-context";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-border bg-surface text-secondary-text">
      <div className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand */}
          <div className="space-y-4">
            <KovaiPGLogo href="/" size="footer" showTagline />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("footer.tagline")}
            </p>
          </div>

          {/* Explore */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              {t("footer.exploreTitle")}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/explore" className="hover:text-primary transition-colors">{t("footer.explorePgs")}</Link></li>
              <li><Link href="/explore#locations" className="hover:text-primary transition-colors">{t("footer.popularLocations")}</Link></li>
              <li><Link href="/explore?college=col-psg-tech" className="hover:text-primary transition-colors">{t("footer.nearColleges")}</Link></li>
            </ul>
          </div>

          {/* For Students */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              {t("footer.forStudentsTitle")}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/how-it-works" className="hover:text-primary transition-colors">{t("footer.howItWorks")}</Link></li>
              <li><Link href="/student/saved" className="hover:text-primary transition-colors">{t("footer.savedPgs")}</Link></li>
              <li><Link href="/help" className="hover:text-primary transition-colors">{t("footer.help")}</Link></li>
            </ul>
          </div>

          {/* For Owners */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              {t("footer.forOwnersTitle")}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/owner/login" className="hover:text-primary transition-colors">{t("footer.listYourPg")}</Link></li>
              <li><Link href="/owner/login" className="hover:text-primary transition-colors">{t("footer.ownerLogin")}</Link></li>
              <li><Link href="/help#owners" className="hover:text-primary transition-colors">{t("footer.ownerHelp")}</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              {t("footer.companyTitle")}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/about" className="hover:text-primary transition-colors">{t("footer.aboutUs")}</Link></li>
              <li><Link href="/contact" className="hover:text-primary transition-colors">{t("footer.contact")}</Link></li>
              <li><Link href="/privacy" className="hover:text-primary transition-colors">{t("footer.privacy")}</Link></li>
              <li><Link href="/terms" className="hover:text-primary transition-colors">{t("footer.terms")}</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold tracking-wider text-secondary-text">
              BUILD &amp; DEVELOP BY REJIESH ASHWANTH V
            </p>
            <p>{t("footer.allRightsReserved")}</p>
          </div>
          <p>{t("footer.cityTagline")}</p>
        </div>
      </div>
    </footer>
  );
}
