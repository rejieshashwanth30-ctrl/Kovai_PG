"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type {
  AnalyticsEventType,
  Enquiry,
  EnquiryStatus,
  FoodPreference,
  ListingReport,
  ListingStatus,
  LocationRecord,
  NotificationItem,
  Owner,
  PreferenceStrength,
  Property,
  ReportStatus,
  Student,
  UserRole,
  VerificationStatus,
} from "@/types/domain";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";
import type { CreatePropertyInput } from "@/lib/validation";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "default" | "success" | "warning" | "danger";
}

export interface ApiResult {
  ok: boolean;
  error?: string;
}

interface AuthSession {
  isAuthenticated: boolean;
  role: UserRole;
  userId: string;
  name: string;
  email: string;
}

export interface EnquiryPayload {
  propertyId: string;
  roomTypeLabel: string;
  budget: number;
  preferredMoveInDate: string;
  occupants?: number | null;
  foodPreference?: FoodPreference | null;
  acPreference?: PreferenceStrength | null;
  message: string;
}

export type OwnerAccountState =
  | "idle"
  | "loading"
  | "active"
  | "not_provisioned"
  | "suspended"
  | "error";

interface MarketplaceContextValue {
  properties: Property[];
  owners: Owner[];
  students: Student[];
  currentStudent: Student;
  currentOwner: Owner;
  ownerAccountState: OwnerAccountState;
  locations: LocationRecord[];
  enquiries: Enquiry[];
  reports: ListingReport[];
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  unreadEnquiryCount: number;
  savedIds: string[];
  recentlyViewedIds: string[];
  session: AuthSession;
  toasts: ToastItem[];
  isHydrated: boolean;
  marketplaceLoading: boolean;
  marketplaceError: string | null;
  dbConnected: boolean;

  // Toast helpers
  showToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;

  // Marketplace refresh
  retryMarketplace: () => Promise<void>;

  // Auth (server-verified Supabase Auth session)
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;

  // Analytics tracking
  trackPropertyEvent: (propertyId: string, type: Exclude<AnalyticsEventType, "ENQUIRY_SENT" | "PROPERTY_SAVE" | "PROPERTY_UNSAVE" | "QR_PREVIEW" | "QR_DOWNLOAD">) => void;

  // Student interactions (strictly backed by Neon PostgreSQL)
  toggleSaved: (propertyId: string) => Promise<ApiResult>;
  markViewed: (propertyId: string) => void;
  updateStudentProfile: (updates: Partial<Student>) => Promise<ApiResult>;
  sendEnquiry: (payload: EnquiryPayload) => Promise<{ ok: boolean; enquiry?: Enquiry; error?: string }>;
  submitReview: (payload: {
    propertyId: string;
    rating: number;
    comment: string;
    roomContext?: string;
  }) => Promise<ApiResult>;
  replyToReview: (propertyId: string, reviewId: string, message: string) => Promise<ApiResult>;
  submitReport: (payload: {
    propertyId: string;
    reason: string;
    details: string;
  }) => Promise<ApiResult>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: (role: UserRole) => Promise<void>;

  // Owner management
  addProperty: (
    property: CreatePropertyInput
  ) => Promise<{ ok: boolean; property?: Property; error?: string }>;
  updateProperty: (id: string, updates: Partial<Property>) => Promise<ApiResult>;
  updateAvailability: (
    id: string,
    availableBeds: number,
    roomUpdates?: Array<{ roomId: string; availableBeds: number }>
  ) => Promise<ApiResult>;
  setListingStatus: (id: string, status: ListingStatus) => Promise<ApiResult>;
  updateEnquiryStatus: (id: string, status: EnquiryStatus, note?: string) => Promise<ApiResult>;
  updateOwnerProfile: (ownerId: string, updates: Partial<Owner>) => Promise<ApiResult>;

  // Admin management
  verifyProperty: (id: string, status: VerificationStatus, note?: string) => Promise<ApiResult>;
  deleteProperty: (id: string) => Promise<ApiResult>;
  setOwnerStatus: (ownerId: string, status: Owner["status"]) => Promise<ApiResult>;
  setStudentStatus: (studentId: string, status: "active" | "suspended") => Promise<ApiResult>;
  updateReportStatus: (id: string, status: ReportStatus) => Promise<ApiResult>;
  addLocation: (loc: Omit<LocationRecord, "id">) => Promise<ApiResult>;
  toggleLocationActive: (id: string) => Promise<ApiResult>;
}

const RECENT_VIEWED_KEY = "kovai_pg_recently_viewed_v1";

const EMPTY_SESSION: AuthSession = {
  isAuthenticated: false,
  role: "student",
  userId: "",
  name: "",
  email: "",
};

const EMPTY_STUDENT: Student = {
  id: "",
  name: "",
  email: "",
  requiredFacilities: [],
  joinedAt: "",
  enquiriesCount: 0,
  status: "active",
};

const EMPTY_OWNER: Owner = {
  id: "",
  name: "Property Owner",
  email: "",
  maskedPhone: "+91 ••••• ••000",
  hasWhatsapp: false,
  verified: false,
  memberSince: "",
  responseTimeLabel: "New host",
  responseRatePercent: 100,
  propertiesCount: 0,
  status: "active",
};

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [properties, setProperties] = useState<Property[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [currentStudent, setCurrentStudent] = useState<Student>(EMPTY_STUDENT);
  const [currentOwner, setCurrentOwner] = useState<Owner>(EMPTY_OWNER);
  const [ownerAccountState, setOwnerAccountState] = useState<OwnerAccountState>("idle");
  const [locations, setLocations] = useState<LocationRecord[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [unreadEnquiryCount, setUnreadEnquiryCount] = useState(0);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [session, setSession] = useState<AuthSession>(EMPTY_SESSION);
  const activeUserIdRef = useRef("");
  useEffect(() => {
    activeUserIdRef.current = session.isAuthenticated ? session.userId : "";
  }, [session.isAuthenticated, session.userId]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [marketplaceLoading, setMarketplaceLoading] = useState(true);
  const [marketplaceError, setMarketplaceError] = useState<string | null>(null);
  const [dbConnected, setDbConnected] = useState(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const clearPrivateState = useCallback(() => {
    setSession(EMPTY_SESSION);
    setCurrentStudent(EMPTY_STUDENT);
    setCurrentOwner(EMPTY_OWNER);
    setOwnerAccountState("idle");
    setSavedIds([]);
    setEnquiries([]);
    setReports([]);
    setNotifications([]);
    setUnreadNotificationCount(0);
    setUnreadEnquiryCount(0);
  }, []);

  const loadPublicMarketplace = useCallback(async (isCancelled: () => boolean = () => false) => {
    if (!isCancelled()) {
      setMarketplaceLoading(true);
      setMarketplaceError(null);
    }
    try {
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      if (!res.ok) {
        if (!isCancelled()) {
          setProperties([]);
          setOwners([]);
          setLocations([]);
          setDbConnected(false);
          setMarketplaceError("Marketplace temporarily unavailable. Please try again.");
        }
        return;
      }
      const data = (await res.json()) as {
        properties?: Property[];
        owners?: Owner[];
        locations?: LocationRecord[];
      };
      if (!isCancelled()) {
        setProperties(data.properties ?? []);
        setOwners(data.owners ?? []);
        setLocations(data.locations ?? []);
        setDbConnected(true);
        setMarketplaceError(null);
      }
    } catch {
      if (!isCancelled()) {
        setProperties([]);
        setOwners([]);
        setLocations([]);
        setDbConnected(false);
        setMarketplaceError("Unable to connect right now. Please check your connection and try again.");
      }
    } finally {
      if (!isCancelled()) setMarketplaceLoading(false);
    }
  }, []);

  const hydrateAuthenticatedUser = useCallback(
    async (
      supabase: ReturnType<typeof createSupabaseClient>,
      isCancelled: () => boolean = () => false
    ) => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (isCancelled()) return;

        if (!user) {
          clearPrivateState();
          return;
        }

        const role = getRoleFromSupabaseUser(user);
        const name =
          (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
          user.email?.split("@")[0] ||
          "User";
        const email = user.email ?? "";

        setSession({ isAuthenticated: true, role, userId: user.id, name, email });

        if (role === "admin") {
          const admRes = await fetch("/api/admin/overview", { cache: "no-store" });
          if (admRes.status === 401 && !isCancelled()) {
            clearPrivateState();
            if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin") && window.location.pathname !== "/admin/login") {
              window.location.assign("/admin/login?error=session_expired");
            }
            return;
          }
          if (admRes.ok && !isCancelled()) {
            const adm = await admRes.json();
            if (adm.properties) setProperties(adm.properties);
            if (adm.owners) setOwners(adm.owners);
            if (adm.students) setStudents(adm.students);
            if (adm.locations) setLocations(adm.locations);
            if (adm.enquiries) setEnquiries(adm.enquiries);
            if (adm.reports) setReports(adm.reports);
          }
        } else if (role === "owner") {
          setOwnerAccountState("loading");
          const [ownRes, savedRes] = await Promise.all([
            fetch("/api/owner/me", { cache: "no-store" }),
            fetch("/api/student/saved", { cache: "no-store" }).catch(() => null),
          ]);
          if (savedRes && savedRes.ok && !isCancelled()) {
            const savedData = (await savedRes.json()) as { savedIds?: string[] };
            setSavedIds(savedData.savedIds ?? []);
          }
          if (ownRes.ok && !isCancelled()) {
            const own = (await ownRes.json()) as {
              owner?: Owner | null;
              properties?: Property[];
              enquiries?: Enquiry[];
              notifications?: NotificationItem[];
              unreadCount?: number;
              unreadEnquiryCount?: number;
            };
            if (!own.owner) {
              // Do NOT silently auto-create Owner records client-side
              setCurrentOwner(EMPTY_OWNER);
              setOwnerAccountState("not_provisioned");
              setEnquiries([]);
              setNotifications([]);
              setUnreadNotificationCount(0);
              setUnreadEnquiryCount(0);
              return;
            }
            if (own.owner.status === "suspended") {
              setCurrentOwner(own.owner);
              setOwnerAccountState("suspended");
              setEnquiries([]);
              setNotifications([]);
              setUnreadNotificationCount(0);
              setUnreadEnquiryCount(0);
              return;
            }
            setCurrentOwner(own.owner);
            setOwnerAccountState("active");
            if (own.properties && own.properties.length > 0) {
              setProperties((prev) => {
                const byId = new Map(prev.map((p) => [p.id, p]));
                for (const op of own.properties!) byId.set(op.id, op);
                return Array.from(byId.values());
              });
            }
            setEnquiries(own.enquiries ?? []);
            const ownNotifs = own.notifications ?? [];
            setNotifications(ownNotifs);
            setUnreadNotificationCount(
              typeof own.unreadCount === "number"
                ? own.unreadCount
                : ownNotifs.filter((n) => !n.read).length
            );
            setUnreadEnquiryCount(
              typeof own.unreadEnquiryCount === "number"
                ? own.unreadEnquiryCount
                : ownNotifs.filter((n) => n.kind === "enquiry" && !n.read).length
            );
          } else if (!isCancelled()) {
            setCurrentOwner(EMPTY_OWNER);
            setOwnerAccountState("error");
            setEnquiries([]);
            setNotifications([]);
            setUnreadNotificationCount(0);
            setUnreadEnquiryCount(0);
          }
        } else {
          const fallbackStudent: Student = {
            ...EMPTY_STUDENT,
            id: user.id,
            name,
            email,
            joinedAt: new Date().toISOString().slice(0, 10),
          };
          const stuRes = await fetch("/api/student/me", { cache: "no-store" });
          if (stuRes.ok && !isCancelled()) {
            const stu = (await stuRes.json()) as {
              student?: Student | null;
              enquiries?: Enquiry[];
              savedIds?: string[];
              notifications?: NotificationItem[];
              unreadCount?: number;
              unreadEnquiryCount?: number;
            };
            if (stu.student) {
              setCurrentStudent(stu.student);
            } else {
              const recRes = await fetch("/api/auth/profile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
              }).catch(() => null);
              if (recRes && recRes.ok && !isCancelled()) {
                const rec = (await recRes.json()) as { student?: Student };
                setCurrentStudent(rec.student ?? fallbackStudent);
              } else if (!isCancelled()) {
                setCurrentStudent(fallbackStudent);
              }
            }
            setEnquiries(stu.enquiries ?? []);
            setSavedIds(stu.savedIds ?? []);
            const stuNotifs = stu.notifications ?? [];
            setNotifications(stuNotifs);
            setUnreadNotificationCount(
              typeof stu.unreadCount === "number"
                ? stu.unreadCount
                : stuNotifs.filter((n) => !n.read).length
            );
            setUnreadEnquiryCount(
              typeof stu.unreadEnquiryCount === "number"
                ? stu.unreadEnquiryCount
                : stuNotifs.filter((n) => n.kind === "enquiry" && !n.read).length
            );
          } else if (!isCancelled()) {
            setCurrentStudent(fallbackStudent);
          }
        }
      } catch {
        if (!isCancelled()) clearPrivateState();
      }
    },
    [clearPrivateState]
  );

  useEffect(() => {
    // Only non-sensitive browsing history IDs are kept in localStorage (NEVER auth, roles, or saved PGs)
    try {
      const raw = window.localStorage.getItem(RECENT_VIEWED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setRecentlyViewedIds(parsed.filter((x): x is string => typeof x === "string").slice(0, 12));
        }
      }
    } catch {
      // Ignore corrupt localStorage payloads
    }

    let cancelled = false;
    let lastUserId: string | null = null;
    let supabase: ReturnType<typeof createSupabaseClient> | null = null;
    if (isSupabaseConfigured()) {
      try {
        supabase = createSupabaseClient();
      } catch {
        supabase = null;
      }
    }

    async function hydrate() {
      await loadPublicMarketplace(() => cancelled);
      if (!supabase) {
        if (!cancelled) {
          clearPrivateState();
          setIsHydrated(true);
        }
        return;
      }
      await hydrateAuthenticatedUser(supabase, () => cancelled);
      if (!cancelled) setIsHydrated(true);
    }

    void hydrate();

    const listener = supabase?.auth.onAuthStateChange((event, nextSession) => {
      if (event === "SIGNED_OUT" || !nextSession?.user) {
        lastUserId = null;
        clearPrivateState();
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        if (event === "SIGNED_IN" && lastUserId === nextSession.user.id) return;
        lastUserId = nextSession.user.id;
        if (supabase) void hydrateAuthenticatedUser(supabase, () => cancelled);
        return;
      }
      if (event === "TOKEN_REFRESHED") {
        lastUserId = nextSession.user.id;
      }
    });

    return () => {
      cancelled = true;
      listener?.data.subscription.unsubscribe();
    };
  }, [clearPrivateState, hydrateAuthenticatedUser, loadPublicMarketplace]);

  const refreshNotifications = useCallback(async () => {
    if (!session.isAuthenticated) return;
    const expectedUserId = session.userId;
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications?: NotificationItem[];
        unreadCount?: number;
        unreadEnquiryCount?: number;
      };
      // Guard against stale response arriving after account switch or logout
      if (activeUserIdRef.current !== expectedUserId) return;
      setNotifications(data.notifications ?? []);
      if (typeof data.unreadCount === "number") {
        setUnreadNotificationCount(data.unreadCount);
      }
      if (typeof data.unreadEnquiryCount === "number") {
        setUnreadEnquiryCount(data.unreadEnquiryCount);
      }
    } catch {
      // Non-fatal background sync error
    }
  }, [session.isAuthenticated, session.userId]);

  // Single shared visibility-aware live unread sync across all pages (no duplicate subscriptions).
  // Polls lightweight COUNT(*) endpoint every 15s ONLY while tab is visible, plus on focus/visibility.
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !session.isAuthenticated ||
      (session.role !== "student" && session.role !== "owner")
    ) {
      return;
    }

    let cancelled = false;
    const expectedUserId = session.userId;
    let lastTotal: number | null = null;
    let lastEnq: number | null = null;
    let lastCheckAt = 0;

    async function checkUnreadSummary() {
      if (cancelled || document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastCheckAt < 5_000) return;
      lastCheckAt = now;
      try {
        const res = await fetch("/api/notifications/summary", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          unreadCount?: number;
          unreadEnquiryCount?: number;
        };
        if (cancelled) return;
        const nextTotal = typeof data.unreadCount === "number" ? data.unreadCount : 0;
        const nextEnq = typeof data.unreadEnquiryCount === "number" ? data.unreadEnquiryCount : 0;

        const changed =
          (lastTotal !== null && nextTotal !== lastTotal) ||
          (lastEnq !== null && nextEnq !== lastEnq);
        lastTotal = nextTotal;
        lastEnq = nextEnq;

        if (activeUserIdRef.current !== expectedUserId) return;
        setUnreadNotificationCount(nextTotal);
        setUnreadEnquiryCount(nextEnq);

        if (changed) {
          void refreshNotifications();
        }
      } catch {
        // Ignore transient network hiccups during background sync
      }
    }

    const intervalId = window.setInterval(() => {
      void checkUnreadSummary();
    }, 30_000);

    const onFocus = () => {
      void checkUnreadSummary();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkUnreadSummary();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [session.isAuthenticated, session.role, session.userId, refreshNotifications]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [isHydrated, recentlyViewedIds]);

  const retryMarketplace = useCallback(async () => {
    await loadPublicMarketplace();
  }, [loadPublicMarketplace]);

  const refreshSession = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      clearPrivateState();
      return;
    }
    try {
      const supabase = createSupabaseClient();
      await hydrateAuthenticatedUser(supabase);
    } catch {
      clearPrivateState();
    }
  }, [clearPrivateState, hydrateAuthenticatedUser]);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        const supabase = createSupabaseClient();
        await supabase.auth.signOut();
      } catch {
        // Still clear local UI state even if network signOut fails
      }
    }
    clearPrivateState();
    showToast({ title: "Logged out", description: "You have been signed out.", variant: "default" });
  }, [clearPrivateState, showToast]);

  const trackPropertyEvent = useCallback(
    (
      propertyId: string,
      type: Exclude<AnalyticsEventType, "ENQUIRY_SENT" | "PROPERTY_SAVE" | "PROPERTY_UNSAVE" | "QR_PREVIEW" | "QR_DOWNLOAD">
    ) => {
      fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, type }),
      })
        .then((res) => {
          if (!res.ok) return;
          setProperties((prev) =>
            prev.map((p) => {
              if (p.id !== propertyId) return p;
              if (type === "PROPERTY_VIEW") return { ...p, viewsCount: p.viewsCount + 1 };
              if (type === "WHATSAPP_CLICK") {
                return {
                  ...p,
                  whatsappClicksCount: (p.whatsappClicksCount ?? 0) + 1,
                  contactClicksCount: (p.contactClicksCount ?? 0) + 1,
                };
              }
              if (type === "PHONE_CLICK") {
                return {
                  ...p,
                  phoneClicksCount: (p.phoneClicksCount ?? 0) + 1,
                  contactClicksCount: (p.contactClicksCount ?? 0) + 1,
                };
              }
              if (type === "DIRECTIONS_CLICK") {
                return { ...p, directionsClicksCount: (p.directionsClicksCount ?? 0) + 1 };
              }
              return p;
            })
          );
        })
        .catch(() => {});
    },
    []
  );

  const toggleSaved = useCallback(
    async (propertyId: string): Promise<ApiResult> => {
      if (!session.isAuthenticated) {
        showToast({
          title: "Sign in to save PGs",
          description: "Create a free student account to build your shortlist.",
          variant: "warning",
        });
        return { ok: false, error: "Authentication required." };
      }

      const wasSaved = savedIds.includes(propertyId);
      const prop = properties.find((p) => p.id === propertyId);

      // Optimistic toggle with rollback if server rejects
      setSavedIds((prev) => (wasSaved ? prev.filter((id) => id !== propertyId) : [propertyId, ...prev]));

      try {
        const res = wasSaved
          ? await fetch(`/api/student/saved/${encodeURIComponent(propertyId)}`, { method: "DELETE" })
          : await fetch("/api/student/saved", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ propertyId }),
            });

        if (!res.ok) {
          setSavedIds((prev) => (wasSaved ? [propertyId, ...prev] : prev.filter((id) => id !== propertyId)));
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          showToast({
            title: "Could not update saved PGs",
            description: data.error ?? "Please try again.",
            variant: "danger",
          });
          return { ok: false, error: data.error ?? "Failed to update saved PGs." };
        }

        setProperties((prev) =>
          prev.map((p) =>
            p.id === propertyId
              ? { ...p, savesCount: Math.max(0, (p.savesCount ?? 0) + (wasSaved ? -1 : 1)) }
              : p
          )
        );
        showToast({
          title: wasSaved ? "Removed from Saved PGs" : "Saved property",
          description: prop ? `${prop.name} ${wasSaved ? "removed." : "added to your shortlist."}` : undefined,
          variant: wasSaved ? "default" : "success",
        });
        return { ok: true };
      } catch {
        setSavedIds((prev) => (wasSaved ? [propertyId, ...prev] : prev.filter((id) => id !== propertyId)));
        showToast({ title: "Network error", description: "Please try again.", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [session.isAuthenticated, savedIds, properties, showToast]
  );

  const markViewed = useCallback(
    (propertyId: string) => {
      setRecentlyViewedIds((prev) => [propertyId, ...prev.filter((id) => id !== propertyId)].slice(0, 12));
      try {
        const key = `kovai_viewed_${propertyId}`;
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, "1");
          trackPropertyEvent(propertyId, "PROPERTY_VIEW");
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
    },
    [trackPropertyEvent]
  );

  const updateStudentProfile = useCallback(
    async (updates: Partial<Student>): Promise<ApiResult> => {
      if (!session.isAuthenticated) {
        showToast({ title: "Sign in required", description: "Please log in to save preferences.", variant: "warning" });
        return { ok: false, error: "Authentication required." };
      }
      try {
        const res = await fetch("/api/student/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: updates.name,
            phone: updates.phone,
            collegeId: updates.collegeId,
            preferredArea: updates.preferredArea,
            gender: updates.gender,
            budgetMin: updates.budgetMin,
            budgetMax: updates.budgetMax,
            preferredSharing: updates.preferredSharing,
            foodPreference: updates.foodPreference,
            acPreference: updates.acPreference,
            wifiPreference: updates.wifiPreference,
            maxDistanceKm: updates.maxDistanceKm,
            requiredFacilities: updates.requiredFacilities,
            preferredLanguages: updates.preferredLanguages,
            moveInMonth: updates.moveInMonth,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { student?: Student; error?: string };
        if (!res.ok || !data.student) {
          showToast({
            title: "Could not save preferences",
            description: data.error ?? "Please try again.",
            variant: "danger",
          });
          return { ok: false, error: data.error ?? "Save failed." };
        }
        setCurrentStudent(data.student);
        showToast({ title: "Saved", description: "Your profile and preferences have been updated.", variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", description: "Could not save preferences.", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [session.isAuthenticated, showToast]
  );

  const sendEnquiry = useCallback(
    async (payload: EnquiryPayload): Promise<{ ok: boolean; enquiry?: Enquiry; error?: string }> => {
      if (!session.isAuthenticated) {
        return { ok: false, error: "Please log in to send an enquiry." };
      }
      try {
        const res = await fetch("/api/enquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as Enquiry & { error?: string };
        if (!res.ok) {
          const msg = data.error ?? "Couldn't send your enquiry. Please try again.";
          showToast({ title: "Enquiry not sent", description: msg, variant: "danger" });
          return { ok: false, error: msg };
        }
        setEnquiries((prev) => [data, ...prev]);
        setProperties((prev) =>
          prev.map((p) => (p.id === payload.propertyId ? { ...p, enquiriesCount: p.enquiriesCount + 1 } : p))
        );
        showToast({
          title: "Enquiry sent successfully.",
          description: "The owner can now contact you.",
          variant: "success",
        });
        return { ok: true, enquiry: data };
      } catch {
        const msg = "Couldn't send your enquiry. Please try again.";
        showToast({ title: "Network error", description: msg, variant: "danger" });
        return { ok: false, error: msg };
      }
    },
    [session.isAuthenticated, showToast]
  );

  const submitReview = useCallback(
    async (payload: { propertyId: string; rating: number; comment: string; roomContext?: string }): Promise<ApiResult> => {
      if (!session.isAuthenticated) {
        showToast({ title: "Sign in required", variant: "warning" });
        return { ok: false, error: "Authentication required." };
      }
      try {
        const res = await fetch("/api/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "create", ...payload }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          showToast({ title: "Review not posted", description: data.error ?? "Please try again.", variant: "danger" });
          return { ok: false, error: data.error };
        }
        await loadPublicMarketplace();
        showToast({ title: "Review posted", description: "Thank you for helping fellow students.", variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [session.isAuthenticated, loadPublicMarketplace, showToast]
  );

  const replyToReview = useCallback(
    async (propertyId: string, reviewId: string, message: string): Promise<ApiResult> => {
      try {
        const res = await fetch("/api/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reply", reviewId, message: message.trim() }),
        });
        if (!res.ok) {
          showToast({ title: "Could not post reply", variant: "danger" });
          return { ok: false, error: "Reply failed." };
        }
        const now = new Date().toISOString().slice(0, 10);
        setProperties((prev) =>
          prev.map((p) =>
            p.id !== propertyId
              ? p
              : {
                  ...p,
                  reviews: p.reviews.map((r) =>
                    r.id === reviewId ? { ...r, ownerReply: { message: message.trim(), repliedAt: now } } : r
                  ),
                }
          )
        );
        showToast({ title: "Owner reply posted", variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const submitReport = useCallback(
    async (payload: { propertyId: string; reason: string; details: string }): Promise<ApiResult> => {
      if (!session.isAuthenticated) {
        return { ok: false, error: "Please log in to report a listing." };
      }
      try {
        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as ListingReport & { error?: string };
        if (!res.ok) {
          const msg = data.error ?? "Could not submit report. Please try again.";
          showToast({ title: "Report failed", description: msg, variant: "danger" });
          return { ok: false, error: msg };
        }
        setReports((prev) => [data, ...prev]);
        showToast({
          title: "Thanks. Your report has been submitted for review.",
          variant: "success",
        });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", description: "Please try again.", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [session.isAuthenticated, showToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      const target = notifications.find((n) => n.id === id);
      if (!target || target.read) return;

      // Optimistic update for snappy badge feedback
      const prevNotifications = notifications;
      const prevUnread = unreadNotificationCount;
      const prevUnreadEnq = unreadEnquiryCount;
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnreadNotificationCount((c) => Math.max(0, c - 1));
      if (target.kind === "enquiry") {
        setUnreadEnquiryCount((c) => Math.max(0, c - 1));
      }

      try {
        const res = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
          method: "PATCH",
        });
        if (!res.ok) {
          setNotifications(prevNotifications);
          setUnreadNotificationCount(prevUnread);
          setUnreadEnquiryCount(prevUnreadEnq);
          return;
        }
        const data = (await res.json()) as {
          unreadCount?: number;
          unreadEnquiryCount?: number;
        };
        if (typeof data.unreadCount === "number") {
          setUnreadNotificationCount(data.unreadCount);
        }
        if (typeof data.unreadEnquiryCount === "number") {
          setUnreadEnquiryCount(data.unreadEnquiryCount);
        }
      } catch {
        setNotifications(prevNotifications);
        setUnreadNotificationCount(prevUnread);
        setUnreadEnquiryCount(prevUnreadEnq);
      }
    },
    [notifications, unreadNotificationCount, unreadEnquiryCount]
  );

  const markAllNotificationsRead = useCallback(
    async (role: UserRole) => {
      const prevNotifications = notifications;
      const prevUnread = unreadNotificationCount;
      const prevUnreadEnq = unreadEnquiryCount;

      setNotifications((prev) => prev.map((n) => (n.role === role ? { ...n, read: true } : n)));
      setUnreadNotificationCount(0);
      setUnreadEnquiryCount(0);

      try {
        const res = await fetch("/api/notifications/mark-all-read", {
          method: "POST",
        });
        if (!res.ok) {
          setNotifications(prevNotifications);
          setUnreadNotificationCount(prevUnread);
          setUnreadEnquiryCount(prevUnreadEnq);
          showToast({ title: "Could not mark notifications read", variant: "danger" });
          return;
        }
        showToast({ title: "All notifications marked read", variant: "default" });
      } catch {
        setNotifications(prevNotifications);
        setUnreadNotificationCount(prevUnread);
        setUnreadEnquiryCount(prevUnreadEnq);
        showToast({ title: "Network error", variant: "danger" });
      }
    },
    [notifications, unreadNotificationCount, unreadEnquiryCount, showToast]
  );

  const addProperty: MarketplaceContextValue["addProperty"] = useCallback(
    async (payload) => {
      try {
        const res = await fetch("/api/properties", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as Property & {
          error?: string;
          details?: Record<string, string[] | undefined>;
        };
        if (!res.ok) {
          const detailMsg = data.details
            ? Object.values(data.details).flat().find((m): m is string => Boolean(m))
            : undefined;
          const message = data.error && data.error !== "Invalid property data."
            ? data.error
            : detailMsg ?? data.error ?? "Could not publish property. Please check your entries.";
          showToast({ title: "Could not publish property", description: message, variant: "danger" });
          return { ok: false, error: message };
        }
        setProperties((prev) => [data, ...prev]);
        showToast({
          title: "Submitted for verification",
          description: `${data.name} is now in the admin verification queue.`,
          variant: "success",
        });
        return { ok: true, property: data };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const updateProperty = useCallback(
    async (id: string, updates: Partial<Property>): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: updates.name,
            description: updates.description,
            type: updates.type,
            gender: updates.gender,
            location: updates.location,
            nearbyColleges: updates.nearbyColleges?.map((nc) => ({
              collegeId: nc.collegeId,
              distanceKm: nc.distanceKm,
            })),
            facilities: updates.facilities,
            houseRules: updates.houseRules,
            noticePeriodDays: updates.noticePeriodDays,
            languagesSpoken: updates.languagesSpoken,
            foodAvailable: updates.foodAvailable,
            foodTypes: updates.foodTypes,
            dietaryOptions: updates.dietaryOptions,
            selfCookingAllowed: updates.selfCookingAllowed,
            kitchenAvailable: updates.kitchenAvailable,
            curfewTime: updates.curfewTime,
            visitorPolicy: updates.visitorPolicy,
            visitorTime: updates.visitorTime,
            laundryOptions: updates.laundryOptions,
            powerBackup: updates.powerBackup,
            nearestMainRoad: updates.nearestMainRoad,
            nearestBusStop: updates.nearestBusStop,
            approxWalkTime: updates.approxWalkTime,
            twoWheelerParking: updates.twoWheelerParking,
            shortStayAvailable: updates.shortStayAvailable,
            shortStayDailyAvailable: updates.shortStayDailyAvailable,
            shortStayWeeklyAvailable: updates.shortStayWeeklyAvailable,
            shortStayDailyPrice: updates.shortStayDailyPrice,
            shortStayWeeklyPrice: updates.shortStayWeeklyPrice,
            shortStayMinimumNights: updates.shortStayMinimumNights,
            shortStayNotes: updates.shortStayNotes,
            entranceCctv: updates.entranceCctv,
            securityGuard: updates.securityGuard,
            streetLighting: updates.streetLighting,
            secureEntrance: updates.secureEntrance,
            drinkingWaterSource: updates.drinkingWaterSource,
            waterloggingStatus: updates.waterloggingStatus,
            waterloggingNotes: updates.waterloggingNotes,
            foodCharge: updates.foodCharge,
            foodIncluded: updates.foodIncluded,
            electricityCharge: updates.electricityCharge,
            electricityIncluded: updates.electricityIncluded,
            maintenanceCharge: updates.maintenanceCharge,
            maintenanceIncluded: updates.maintenanceIncluded,
            otherMonthlyCharge: updates.otherMonthlyCharge,
            otherChargeLabel: updates.otherChargeLabel,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Property & { error?: string };
        if (!res.ok) {
          showToast({ title: "Update failed", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setProperties((prev) => prev.map((p) => (p.id === id ? data : p)));
        showToast({ title: "Property updated", description: "Changes saved successfully.", variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const updateAvailability = useCallback(
    async (
      id: string,
      availableBeds: number,
      roomUpdates?: Array<{ roomId: string; availableBeds: number }>
    ): Promise<ApiResult> => {
      const clamped = Math.max(0, availableBeds);
      const body = roomUpdates && roomUpdates.length > 0 ? { roomUpdates } : { availableBeds: clamped };
      try {
        const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await res.json().catch(() => ({}))) as Property & { error?: string };
        if (!res.ok) {
          showToast({ title: "Update failed", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setProperties((prev) => prev.map((p) => (p.id === id ? data : p)));
        showToast({
          title: "Availability updated",
          description:
            data.availability.availableBeds === 0
              ? "Marked as full."
              : `Updated just now (${data.availability.availableBeds} beds available).`,
          variant: "success",
        });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const setListingStatus = useCallback(
    async (id: string, status: ListingStatus): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listingStatus: status }),
        });
        const data = (await res.json().catch(() => ({}))) as Property & { error?: string };
        if (!res.ok) {
          showToast({ title: "Could not update status", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setProperties((prev) => prev.map((p) => (p.id === id ? data : p)));
        showToast({
          title: `Listing marked ${status}`,
          description: status === "paused" || status === "suspended" ? "Hidden from public search results." : undefined,
          variant: status === "suspended" ? "warning" : "default",
        });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const updateEnquiryStatus = useCallback(
    async (id: string, status: EnquiryStatus, note?: string): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/enquiries/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, note }),
        });
        const data = (await res.json().catch(() => ({}))) as Enquiry & { error?: string };
        if (!res.ok) {
          showToast({ title: "Update failed", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setEnquiries((prev) => prev.map((e) => (e.id === id ? data : e)));
        showToast({ title: `Enquiry marked ${status}`, variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const updateOwnerProfile = useCallback(
    async (ownerId: string, updates: Partial<Owner>): Promise<ApiResult> => {
      try {
        const res = await fetch("/api/owner/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: updates.name,
            bio: updates.bio ?? null,
            area: updates.area ?? null,
            responseTimeLabel: updates.responseTimeLabel,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { owner?: Owner; error?: string };
        if (!res.ok || !data.owner) {
          showToast({
            title: "Could not save profile",
            description: data.error ?? "Please try again.",
            variant: "danger",
          });
          return { ok: false, error: data.error ?? "Could not save profile." };
        }
        const saved = data.owner;
        setOwners((prev) => prev.map((o) => (o.id === ownerId ? { ...o, ...saved } : o)));
        setCurrentOwner(saved);
        showToast({ title: "Owner profile updated", variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", description: "Please try again.", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const verifyProperty = useCallback(
    async (id: string, status: VerificationStatus, note?: string): Promise<ApiResult> => {
      try {
        const res = await fetch("/api/properties/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ propertyId: id, status, notes: note }),
        });
        const data = (await res.json().catch(() => ({}))) as { property?: Property; error?: string };
        if (!res.ok || !data.property) {
          showToast({ title: "Verification failed", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setProperties((prev) => prev.map((p) => (p.id === id ? data.property! : p)));
        const label =
          status === "verified"
            ? "Property verified"
            : status === "changes_requested"
              ? "Changes required"
              : status === "rejected"
                ? "Property rejected"
                : "Moved to pending";
        showToast({ title: label, description: note, variant: status === "verified" ? "success" : "warning" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const deleteProperty = useCallback(
    async (id: string): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/properties/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!res.ok) {
          showToast({ title: "Delete failed", variant: "danger" });
          return { ok: false, error: "Failed to delete property." };
        }
        setProperties((prev) => prev.filter((p) => p.id !== id));
        showToast({ title: "Listing removed", variant: "danger" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const setOwnerStatus = useCallback(
    async (ownerId: string, status: Owner["status"]): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/admin/owners/${encodeURIComponent(ownerId)}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const data = (await res.json().catch(() => ({}))) as { owner?: Owner; error?: string };
        if (!res.ok || !data.owner) {
          showToast({
            title: "Could not update owner status",
            description: data.error ?? "Please try again.",
            variant: "danger",
          });
          return { ok: false, error: data.error ?? "Could not update owner status." };
        }
        setOwners((prev) => prev.map((o) => (o.id === ownerId ? { ...o, ...data.owner! } : o)));
        showToast({
          title: `Owner account ${status}`,
          description: status === "suspended" ? "Owner mutations are now blocked." : "Owner access restored.",
          variant: status === "suspended" ? "warning" : "success",
        });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", description: "Please try again.", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const setStudentStatus = useCallback(
    async (studentId: string, status: "active" | "suspended"): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/admin/students/${encodeURIComponent(studentId)}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const data = (await res.json().catch(() => ({}))) as { student?: Student; error?: string };
        if (!res.ok || !data.student) {
          showToast({
            title: "Could not update student status",
            description: data.error ?? "Please try again.",
            variant: "danger",
          });
          return { ok: false, error: data.error ?? "Could not update student status." };
        }
        setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, ...data.student! } : s)));
        showToast({
          title: `Student account ${status}`,
          description: status === "suspended" ? "Student mutations are now blocked." : "Student access restored.",
          variant: status === "suspended" ? "warning" : "success",
        });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", description: "Please try again.", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const updateReportStatus = useCallback(
    async (id: string, status: ReportStatus): Promise<ApiResult> => {
      try {
        const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const data = (await res.json().catch(() => ({}))) as ListingReport & { error?: string };
        if (!res.ok) {
          showToast({ title: "Could not update report", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setReports((prev) => prev.map((r) => (r.id === id ? data : r)));
        showToast({ title: `Report updated`, variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const addLocation = useCallback(
    async (loc: Omit<LocationRecord, "id">): Promise<ApiResult> => {
      try {
        const res = await fetch("/api/locations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(loc),
        });
        const data = (await res.json().catch(() => ({}))) as LocationRecord & { error?: string };
        if (!res.ok) {
          showToast({ title: "Could not add location", description: data.error, variant: "danger" });
          return { ok: false, error: data.error };
        }
        setLocations((prev) => [...prev, data]);
        showToast({ title: "Location added", description: `${data.name} is now available in search.`, variant: "success" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [showToast]
  );

  const toggleLocationActive = useCallback(
    async (id: string): Promise<ApiResult> => {
      const target = locations.find((l) => l.id === id);
      if (!target) return { ok: false, error: "Location not found." };
      try {
        const res = await fetch(`/api/locations/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: !target.active }),
        });
        if (!res.ok) {
          showToast({ title: "Update failed", variant: "danger" });
          return { ok: false, error: "Failed to toggle location." };
        }
        setLocations((prev) => prev.map((l) => (l.id === id ? { ...l, active: !l.active } : l)));
        showToast({ title: "Location status updated", variant: "default" });
        return { ok: true };
      } catch {
        showToast({ title: "Network error", variant: "danger" });
        return { ok: false, error: "Network error." };
      }
    },
    [locations, showToast]
  );

  return (
    <MarketplaceContext.Provider
      value={{
        properties,
        owners,
        students,
        currentStudent,
        currentOwner,
        ownerAccountState,
        locations,
        enquiries,
        reports,
        notifications,
        unreadNotificationCount,
        unreadEnquiryCount,
        savedIds,
        recentlyViewedIds,
        session,
        toasts,
        isHydrated,
        marketplaceLoading,
        marketplaceError,
        dbConnected,
        showToast,
        dismissToast,
        retryMarketplace,
        refreshSession,
        logout,
        trackPropertyEvent,
        toggleSaved,
        markViewed,
        updateStudentProfile,
        sendEnquiry,
        submitReview,
        replyToReview,
        submitReport,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        addProperty,
        updateProperty,
        updateAvailability,
        setListingStatus,
        updateEnquiryStatus,
        updateOwnerProfile,
        verifyProperty,
        deleteProperty,
        setOwnerStatus,
        setStudentStatus,
        updateReportStatus,
        addLocation,
        toggleLocationActive,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error("useMarketplace must be used inside MarketplaceProvider");
  }
  return ctx;
}
