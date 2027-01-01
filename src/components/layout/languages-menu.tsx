"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Globe } from "lucide-react";
import { SPOKEN_LANGUAGES } from "@/lib/property-features";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

/**
 * Accessible header popover allowing students to discover PGs by languages spoken
 * by the owner, warden, or accommodation staff.
 * Clearly labeled as stay-language discovery (NOT a website translator).
 */
export function LanguagesMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Languages spoken by PG owners and wardens"
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          open
            ? "border-primary bg-primary-subtle text-primary"
            : "border-transparent text-secondary-text hover:bg-muted hover:text-foreground"
        )}
      >
        <Globe className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
        <span>Languages</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 opacity-70 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Browse PGs by language spoken"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-xl border border-border bg-background p-4 shadow-[var(--shadow-card-hover)]"
        >
          <div className="space-y-1 pb-3 border-b border-border">
            <p className="text-sm font-semibold text-foreground">Languages Spoken</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Find a PG where you can communicate comfortably with the owner or warden.
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {SPOKEN_LANGUAGES.map((lang) => (
              <Link
                key={lang.value}
                href={`/explore?language=${lang.value}`}
                onClick={() => setOpen(false)}
                className="flex min-h-[36px] items-center rounded-lg border border-border bg-surface/60 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {lang.label}
              </Link>
            ))}
          </div>

          <Link
            href="/explore"
            onClick={() => setOpen(false)}
            className="mt-3 block text-center text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
          >
            Browse all Coimbatore stays →
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Compact chip row rendered inside the mobile hamburger drawer so the approved
 * closed mobile header bar stays untouched.
 */
export function MobileLanguagesLinks({ onSelect }: { onSelect: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="my-2 border-t border-border pt-3 space-y-2">
      <div className="flex items-center gap-1.5 px-3">
        <Globe className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
        <p className="text-xs font-semibold text-foreground">
          {t("nav.pgLanguagesTitle")}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5 px-3">
        {SPOKEN_LANGUAGES.map((lang) => (
          <Link
            key={lang.value}
            href={`/explore?language=${lang.value}`}
            onClick={onSelect}
            className="inline-flex min-h-[32px] items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground hover:border-primary hover:text-primary"
          >
            {lang.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
