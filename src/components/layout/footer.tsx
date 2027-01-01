import Link from "next/link";
import { KovaiPGLogo } from "@/components/ui/kovai-pg-logo";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface text-secondary-text">
      <div className="mx-auto max-w-7xl lg:max-w-[1140px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand */}
          <div className="space-y-4">
            <KovaiPGLogo href="/" size="footer" showTagline />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Coimbatore&apos;s student accommodation discovery platform.
            </p>
          </div>

          {/* Explore */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Explore
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/explore" className="hover:text-primary transition-colors">Explore PGs</Link></li>
              <li><Link href="/explore#locations" className="hover:text-primary transition-colors">Popular Locations</Link></li>
              <li><Link href="/explore?college=col-psg-tech" className="hover:text-primary transition-colors">Near Colleges</Link></li>
            </ul>
          </div>

          {/* For Students */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              For Students
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/how-it-works" className="hover:text-primary transition-colors">How It Works</Link></li>
              <li><Link href="/student/saved" className="hover:text-primary transition-colors">Saved PGs</Link></li>
              <li><Link href="/help" className="hover:text-primary transition-colors">Help</Link></li>
            </ul>
          </div>

          {/* For Owners */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              For Owners
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/owner/login" className="hover:text-primary transition-colors">List Your PG</Link></li>
              <li><Link href="/owner/login" className="hover:text-primary transition-colors">Owner Login</Link></li>
              <li><Link href="/help#owners" className="hover:text-primary transition-colors">Owner Help</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Company
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm">
              <li><Link href="/about" className="hover:text-primary transition-colors">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-primary transition-colors">Contact</Link></li>
              <li><Link href="/privacy" className="hover:text-primary transition-colors">Privacy</Link></li>
              <li><Link href="/terms" className="hover:text-primary transition-colors">Terms</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold tracking-wider text-secondary-text">
              BUILD &amp; DEVELOP BY REJIESH ASHWANTH V
            </p>
            <p>© 2026 Kovai PG. All rights reserved.</p>
          </div>
          <p>Find. Compare. Stay. · Coimbatore</p>
        </div>
      </div>
    </footer>
  );
}
