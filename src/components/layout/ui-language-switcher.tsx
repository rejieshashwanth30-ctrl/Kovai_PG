"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { LOCALE_META, SUPPORTED_LOCALES, type Locale } from "@/lib/i18n";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

/**
 * Primary Website UI Language Switcher — placed directly beside the Kovai PG logo
 * on BOTH desktop and mobile headers.
 * Distinct from the "Languages Spoken by PG/Owner" property discovery feature.
 */
export function UiLanguageSwitcher({ className }: { className?: string }) {
  const { locale, meta, setLocale, t } = useLanguage();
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

  function handleSelect(code: Locale) {
    setLocale(code);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div ref={containerRef} className={cn("relative shrink-0", className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t("lang.selectorLabel")} (${meta.nativeName})`}
        className={cn(
          "inline-flex h-8 sm:h-9 items-center gap-1 rounded-lg border px-2 sm:px-2.5 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          open
            ? "border-primary bg-primary-subtle text-primary"
            : "border-border bg-background text-foreground hover:border-border-strong hover:bg-surface"
        )}
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="sm:hidden">{meta.mobileLabel}</span>
        <span className="hidden sm:inline">{meta.nativeName}</span>
        <ChevronDown
          className={cn("h-3 w-3 shrink-0 opacity-70 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t("lang.menuTitle")}
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-border bg-background p-2 shadow-[var(--shadow-card-hover)]"
        >
          <div className="border-b border-border px-2.5 pb-2 pt-1">
            <p className="text-xs font-semibold text-foreground">{t("lang.menuTitle")}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {t("lang.menuSubtitle")}
            </p>
          </div>
          <ul className="mt-1.5 space-y-0.5">
            {SUPPORTED_LOCALES.map((code) => {
              const item = LOCALE_META[code];
              const active = code === locale;
              return (
                <li key={code} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => handleSelect(code)}
                    className={cn(
                      "flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm font-medium transition-colors cursor-pointer",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      active
                        ? "bg-primary-subtle text-primary"
                        : "text-foreground hover:bg-surface"
                    )}
                  >
                    <span>{item.nativeName}</span>
                    {active && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
