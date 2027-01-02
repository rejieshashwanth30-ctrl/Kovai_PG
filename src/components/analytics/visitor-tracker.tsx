"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  HEARTBEAT_INTERVAL_MS,
  MIN_HEARTBEAT_UPDATE_SECONDS,
  isTrackablePublicPath,
} from "@/lib/visitor-analytics";

/**
 * Lightweight, non-blocking first-party anonymous visitor tracker.
 * - Never blocks rendering or shows errors to visitors.
 * - Tracks SPA route changes without inflating unique visitor counts.
 * - Pauses heartbeats when the tab is hidden (`document.visibilityState`).
 * - Excludes `/admin`, `/auth`, `/api`, and static asset paths.
 */
export function VisitorTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string | null>(null);
  const lastHeartbeatAtRef = useRef<number>(0);

  useEffect(() => {
    if (!pathname || !isTrackablePublicPath(pathname)) return;
    if (lastTrackedPathRef.current === pathname) return;

    const isFirstMount = lastTrackedPathRef.current === null;
    lastTrackedPathRef.current = pathname;
    lastHeartbeatAtRef.current = Date.now();

    const payload: { path: string; referrer?: string } = { path: pathname };
    if (isFirstMount && typeof document !== "undefined" && document.referrer) {
      payload.referrer = document.referrer;
    }

    fetch("/api/analytics/visitor", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Analytics is strictly best-effort and must never break the public website
    });
  }, [pathname]);

  useEffect(() => {
    if (!pathname || !isTrackablePublicPath(pathname)) return;

    function sendHeartbeat() {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;

      const now = Date.now();
      if (now - lastHeartbeatAtRef.current < MIN_HEARTBEAT_UPDATE_SECONDS * 1000) return;
      lastHeartbeatAtRef.current = now;

      fetch("/api/analytics/heartbeat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname }),
        keepalive: true,
      }).catch(() => {
        // Silent failure by design
      });
    }

    const timer = window.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeat();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  return null;
}
