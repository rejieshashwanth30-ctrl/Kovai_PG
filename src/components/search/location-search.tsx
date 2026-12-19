"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin, GraduationCap, Building2, X, Navigation } from "lucide-react";
import { buildSearchSuggestions, type SearchSuggestion } from "@/lib/search";
import { DEMO_COLLEGES } from "@/data/locations";
import { useMarketplace } from "@/context/marketplace-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface LocationSearchProps {
  initialQuery?: string;
  placeholder?: string;
  label?: string;
  submitLabel?: string;
  size?: "md" | "lg";
  onSelectSuggestion?: (suggestion: SearchSuggestion) => void;
  onSubmitQuery?: (query: string) => void;
  className?: string;
  autoNavigate?: boolean;
}

export function LocationSearch({
  initialQuery = "",
  placeholder = "Search area, college or locality",
  label,
  submitLabel = "Search",
  size = "lg",
  onSelectSuggestion,
  onSubmitQuery,
  className,
  autoNavigate = true,
}: LocationSearchProps) {
  const router = useRouter();
  const { locations, properties } = useMarketplace();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const suggestions = useMemo(
    () => buildSearchSuggestions(query, locations, DEMO_COLLEGES, properties),
    [query, locations, properties]
  );

  function executeSuggestion(s: SearchSuggestion) {
    setOpen(false);
    setActiveIndex(-1);
    setQuery(s.kind === "near_college" && s.area ? s.area : s.label);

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
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      executeSuggestion(suggestions[activeIndex]);
      return;
    }
    const trimmed = query.trim();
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
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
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

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search PGs in Coimbatore"
        className={cn(
          "flex items-center gap-2 rounded-xl border border-border-strong bg-background transition-shadow focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15",
          size === "lg" ? "p-1.5 sm:p-2 shadow-[var(--shadow-subtle)]" : "p-1"
        )}
      >
        <div className="flex flex-1 items-center gap-2.5 pl-2.5 sm:pl-3 min-w-0">
          <Search
            className={cn("shrink-0 text-muted-foreground", size === "lg" ? "h-5 w-5" : "h-4 w-4")}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0">
            {label && (
              <label
                htmlFor="kovai-location-search"
                className="block text-[11px] font-semibold text-foreground leading-none mb-1"
              >
                {label}
              </label>
            )}
            <input
              id="kovai-location-search"
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                setActiveIndex(-1);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              autoComplete="off"
              role="combobox"
              aria-expanded={open}
              aria-controls="kovai-search-listbox"
              aria-autocomplete="list"
              className={cn(
                "w-full bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none truncate",
                size === "lg" ? "text-sm sm:text-base h-7" : "text-sm h-8"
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
              }}
              aria-label="Clear search"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Button
          type="submit"
          size={size === "lg" ? "lg" : "md"}
          className={cn("shrink-0", size === "lg" ? "px-4 sm:px-6" : "px-4")}
        >
          {submitLabel}
        </Button>
      </form>

      {open && suggestions.length > 0 && (
        <div
          id="kovai-search-listbox"
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-border bg-background shadow-[var(--shadow-popover)] animate-fade-in"
        >
          {!query.trim() && (
            <div className="border-b border-border bg-surface px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Popular colleges & localities
            </div>
          )}
          <ul className="max-h-72 overflow-y-auto py-1">
            {suggestions.map((item, idx) => (
              <li key={item.id} role="option" aria-selected={idx === activeIndex}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    executeSuggestion(item);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                    idx === activeIndex ? "bg-primary-subtle" : "hover:bg-surface"
                  )}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                    {iconForKind(item.kind)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {item.label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.sublabel}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
