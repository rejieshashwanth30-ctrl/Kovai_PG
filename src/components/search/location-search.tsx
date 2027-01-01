"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  GraduationCap,
  Building2,
  X,
  Navigation,
  History,
  LocateFixed,
} from "lucide-react";
import { buildSearchSuggestions, type SearchSuggestion } from "@/lib/search";
import { DEMO_COLLEGES } from "@/data/locations";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

const RECENT_SEARCHES_KEY = "kovai_pg_recent_searches_v1";
const MAX_RECENT_SEARCHES = 5;

interface LocationSearchProps {
  initialQuery?: string;
  placeholder?: string;
  label?: string;
  submitLabel?: string;
  size?: "md" | "lg";
  onSelectSuggestion?: (suggestion: SearchSuggestion) => void;
  onSubmitQuery?: (query: string) => void;
  onUseMyLocation?: () => void;
  className?: string;
  autoNavigate?: boolean;
}

type ActiveDropdownItem =
  | { kind: "recent"; value: string }
  | { kind: "suggestion"; value: SearchSuggestion };

function renderCompletionText(text: string, rawQuery: string) {
  const q = rawQuery.trim();
  if (!q) {
    return <span className="font-semibold text-foreground">{text}</span>;
  }
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx === -1) {
    return <span className="font-semibold text-foreground">{text}</span>;
  }
  if (idx === 0) {
    return (
      <>
        <span className="font-normal text-secondary-text">{text.slice(0, q.length)}</span>
        <span className="font-semibold text-foreground">{text.slice(q.length)}</span>
      </>
    );
  }
  return (
    <>
      <span className="font-normal text-secondary-text">{text.slice(0, idx)}</span>
      <span className="font-semibold text-foreground">{text.slice(idx, idx + q.length)}</span>
      <span className="font-normal text-secondary-text">{text.slice(idx + q.length)}</span>
    </>
  );
}

function categoryLabelKeyForKind(kind: SearchSuggestion["kind"]): string {
  switch (kind) {
    case "college":
      return "search.kindCollege";
    case "near_college":
      return "search.kindNearby";
    case "property":
      return "search.kindListing";
    default:
      return "search.kindArea";
  }
}

export function LocationSearch({
  initialQuery = "",
  placeholder,
  label,
  submitLabel,
  size = "lg",
  onSelectSuggestion,
  onSubmitQuery,
  onUseMyLocation,
  className,
  autoNavigate = true,
}: LocationSearchProps) {
  const router = useRouter();
  const baseId = useId();
  const inputId = `${baseId}-input`;
  const listboxId = `${baseId}-listbox`;

  const { locations, properties } = useMarketplace();
  const { t } = useLanguage();
  const resolvedPlaceholder = placeholder ?? t("search.placeholder");
  const resolvedSubmitLabel = submitLabel ?? t("search.submitLabel");
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Load real stored recent searches only (never pre-seed fake entries)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const clean = parsed
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .slice(0, MAX_RECENT_SEARCHES);
        setRecentSearches(clean);
      }
    } catch {
      // Ignore corrupt localStorage payloads
    }
  }, []);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function saveRecentSearch(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function removeRecentSearch(e: React.MouseEvent, term: string) {
    e.preventDefault();
    e.stopPropagation();
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    setActiveIndex(-1);
    inputRef.current?.focus();
  }

  const suggestions = useMemo(
    () => buildSearchSuggestions(query, locations, DEMO_COLLEGES, properties),
    [query, locations, properties]
  );

  const visibleRecents = !query.trim() ? recentSearches : [];

  const navItems: ActiveDropdownItem[] = useMemo(() => {
    const list: ActiveDropdownItem[] = [];
    for (const r of visibleRecents) list.push({ kind: "recent", value: r });
    for (const s of suggestions) list.push({ kind: "suggestion", value: s });
    return list;
  }, [visibleRecents, suggestions]);

  function executeRecent(term: string) {
    setOpen(false);
    setActiveIndex(-1);
    setQuery(term);
    saveRecentSearch(term);
    if (onSubmitQuery) {
      onSubmitQuery(term);
      return;
    }
    if (autoNavigate) {
      router.push(`/explore?q=${encodeURIComponent(term)}`);
    }
  }

  function executeSuggestion(s: SearchSuggestion) {
    setOpen(false);
    setActiveIndex(-1);
    const displayText = s.kind === "near_college" && s.area ? s.area : s.label;
    setQuery(displayText);
    saveRecentSearch(s.kind === "college" && s.area ? s.label : displayText);

    if (onSelectSuggestion) {
      onSelectSuggestion(s);
      return;
    }

    if (autoNavigate) {
      if (s.kind === "property" && s.propertyId) {
        router.push(`/property/${s.propertyId}`);
      } else if (s.kind === "near_college" && s.collegeId) {
        router.push(`/explore?college=${encodeURIComponent(s.collegeId)}&distance=3`);
      } else if (s.kind === "college" && s.collegeId) {
        router.push(`/explore?college=${encodeURIComponent(s.collegeId)}`);
      } else if (s.kind === "area" && s.area) {
        router.push(`/explore?area=${encodeURIComponent(s.area)}`);
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    if (activeIndex >= 0 && navItems[activeIndex]) {
      const selected = navItems[activeIndex];
      if (selected.kind === "recent") {
        executeRecent(selected.value);
      } else {
        executeSuggestion(selected.value);
      }
      return;
    }
    const trimmed = query.trim();
    if (trimmed) saveRecentSearch(trimmed);
    if (onSubmitQuery) {
      onSubmitQuery(trimmed);
      return;
    }
    if (autoNavigate) {
      router.push(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : "/explore");
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (navItems.length === 0) return;
      setActiveIndex((prev) => (prev < navItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (navItems.length === 0) return;
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : navItems.length - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const iconForKind = (kind: SearchSuggestion["kind"]) => {
    switch (kind) {
      case "college":
        return <GraduationCap className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />;
      case "near_college":
        return <Navigation className="h-4 w-4 text-success shrink-0" aria-hidden="true" />;
      case "property":
        return <Building2 className="h-4 w-4 text-secondary-text shrink-0" aria-hidden="true" />;
      default:
        return <MapPin className="h-4 w-4 text-secondary-text shrink-0" aria-hidden="true" />;
    }
  };

  const isLarge = size === "lg";
  const showDropdown = open && (visibleRecents.length > 0 || suggestions.length > 0);
  const activeOptionId =
    showDropdown && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search PGs in Coimbatore"
        className={cn(
          "group/search flex items-center bg-background border border-border transition-all duration-200",
          isLarge
            ? [
                "min-h-[58px] sm:min-h-[68px] gap-1.5 sm:gap-2 p-1.5 pl-3.5 sm:p-2 sm:pl-5",
                "rounded-2xl sm:rounded-full",
                "shadow-[0_6px_28px_rgb(15_23_42/0.07),0_1px_2px_rgb(15_23_42/0.04)]",
                "hover:border-border-strong hover:shadow-[0_10px_34px_rgb(15_23_42/0.10),0_2px_4px_rgb(15_23_42/0.05)]",
                "focus-within:border-primary/55 focus-within:ring-4 focus-within:ring-primary/10 focus-within:shadow-[0_12px_36px_rgb(36_66_173/0.12)]",
              ]
            : [
                "gap-1 sm:gap-1.5 rounded-xl p-1 border-border-strong",
                "shadow-[0_1px_4px_rgb(15_23_42/0.04)] sm:shadow-[0_2px_10px_rgb(15_23_42/0.05)]",
                "hover:border-primary/45",
                "focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10",
              ]
        )}
      >
        <div
          className={cn(
            "flex flex-1 items-center min-w-0",
            isLarge ? "gap-2.5 sm:gap-3" : "gap-2 pl-2 pr-1"
          )}
        >
          <Search
            className={cn(
              "shrink-0 text-muted-foreground transition-colors duration-200 group-focus-within/search:text-primary",
              isLarge ? "h-[18px] w-[18px] sm:h-5 sm:w-5" : "h-4 w-4"
            )}
            aria-hidden="true"
          />

          <div className="flex-1 min-w-0 py-0.5">
            {label && (
              <label
                htmlFor={inputId}
                className={cn(
                  "block text-[11px] font-semibold tracking-tight text-foreground leading-tight",
                  isLarge ? "sr-only sm:not-sr-only sm:mb-0.5" : "mb-0.5"
                )}
              >
                {label}
              </label>
            )}
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                setActiveIndex(-1);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder={resolvedPlaceholder}
              aria-label={label ? undefined : resolvedPlaceholder}
              autoComplete="off"
              role="combobox"
              aria-expanded={showDropdown}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={activeOptionId}
              className={cn(
                "w-full appearance-none border-0 bg-transparent p-0 m-0 shadow-none outline-none ring-0 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 truncate",
                isLarge ? "text-[14px] sm:text-[15px] h-11 sm:h-6 leading-snug" : "text-sm h-9"
              )}
            />
          </div>

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(-1);
                if (onSubmitQuery) onSubmitQuery("");
                inputRef.current?.focus();
              }}
              aria-label={t("search.clearSearch")}
              className={cn(
                "inline-flex shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer",
                isLarge ? "h-8 w-8" : "h-7 w-7"
              )}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {isLarge && onUseMyLocation && (
          <>
            <span
              className="hidden sm:block h-7 w-px shrink-0 bg-border"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={onUseMyLocation}
              aria-label={t("common.nearMe")}
              title={t("common.nearMe")}
              className={cn(
                "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer",
                "text-secondary-text transition-colors duration-150 hover:bg-surface hover:text-primary",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                "h-11 w-11 rounded-xl sm:h-11 sm:w-auto sm:rounded-full sm:px-3.5 text-xs font-semibold"
              )}
            >
              <LocateFixed className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">{t("common.nearMe")}</span>
            </button>
          </>
        )}

        <button
          type="submit"
          aria-label={resolvedSubmitLabel}
          className={cn(
            "inline-flex shrink-0 items-center justify-center gap-2 font-semibold text-white bg-primary cursor-pointer",
            "transition-all duration-150 hover:bg-primary-hover active:scale-[0.98]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
            isLarge
              ? [
                  "h-11 w-11 rounded-xl sm:h-[50px] sm:w-auto sm:rounded-full sm:px-6 text-sm",
                  "shadow-[0_4px_14px_rgb(36_66_173/0.26)] hover:shadow-[0_6px_18px_rgb(36_66_173/0.34)]",
                ]
              : "h-9 rounded-lg px-3 sm:px-4 text-xs sm:text-sm"
          )}
        >
          {isLarge && <Search className="h-4 w-4 sm:h-[17px] sm:w-[17px]" aria-hidden="true" />}
          <span className={isLarge ? "hidden sm:inline" : undefined}>{resolvedSubmitLabel}</span>
        </button>
      </form>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-[calc(100%+10px)] z-50 overflow-hidden rounded-2xl border border-border bg-background shadow-[0_20px_50px_rgb(15_23_42/0.14)] animate-fade-in"
        >
          {visibleRecents.length > 0 && (
            <div className="border-b border-border">
              <div className="px-4 pt-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t("search.recentSearches")}
              </div>
              <ul className="pb-1.5">
                {visibleRecents.map((term, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={`recent-${term}`}
                      id={`${listboxId}-opt-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      className={cn(
                        "flex items-center justify-between gap-2 px-2.5 mx-1.5 rounded-xl transition-colors duration-150",
                        isActive ? "bg-primary-subtle" : "hover:bg-surface"
                      )}
                    >
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeRecent(term);
                        }}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-1.5 text-left cursor-pointer"
                      >
                        <History
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-foreground">
                          {term}
                        </span>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => removeRecentSearch(e, term)}
                        aria-label={`Remove ${term} from recent searches`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {suggestions.length > 0 && (
            <div>
              {!query.trim() && (
                <div className="px-4 pt-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("search.popularTitle")}
                </div>
              )}
              <ul className="max-h-72 overflow-y-auto py-1.5">
                {suggestions.map((item, sIdx) => {
                  const navIdx = visibleRecents.length + sIdx;
                  const isActive = navIdx === activeIndex;
                  return (
                    <li
                      key={item.id}
                      id={`${listboxId}-opt-${navIdx}`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeSuggestion(item);
                        }}
                        onMouseEnter={() => setActiveIndex(navIdx)}
                        className={cn(
                          "flex w-[calc(100%-0.75rem)] mx-1.5 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer",
                          isActive ? "bg-primary-subtle" : "hover:bg-surface"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                            isActive ? "bg-background shadow-sm" : "bg-surface"
                          )}
                        >
                          {iconForKind(item.kind)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">
                            {renderCompletionText(item.label, query)}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.sublabel}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-secondary-text">
                          {t(categoryLabelKeyForKind(item.kind))}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
