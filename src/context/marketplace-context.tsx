"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  AnalyticsEventType,
  AvailabilityUpdate,
  Enquiry,
  EnquiryStatus,
  ListingReport,
  ListingStatus,
  LocationRecord,
  NotificationItem,
  Owner,
  Property,
  PropertyAnalyticsEvent,
  ReportStatus,
  Review,
  Student,
  UserRole,
  VerificationStatus,
} from "@/types/domain";
import { DEMO_PROPERTIES } from "@/data/demo-properties";
import { DEMO_CURRENT_STUDENT, DEMO_OWNERS, DEMO_STUDENTS } from "@/data/demo-users";
import { DEMO_LOCATIONS } from "@/data/locations";
import {
  createClient as createSupabaseClient,
  isSupabaseConfigured,
} from "@/utils/supabase/client";
import { getRoleFromSupabaseUser } from "@/utils/supabase/auth-helpers";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "default" | "success" | "warning" | "danger";
}

interface AuthSession {
  isAuthenticated: boolean;
  role: UserRole;
  userId: string;
  name: string;
  email: string;
}

interface MarketplaceContextValue {
  properties: Property[];
  owners: Owner[];
  students: Student[];
  currentStudent: Student;
  currentOwner: Owner;
  locations: LocationRecord[];
  enquiries: Enquiry[];
  reports: ListingReport[];
  notifications: NotificationItem[];
  savedIds: string[];
  recentlyViewedIds: string[];
  availabilityLogs: AvailabilityUpdate[];
  analyticsEvents: PropertyAnalyticsEvent[];
  session: AuthSession;
  toasts: ToastItem[];
  isHydrated: boolean;
  dbConnected: boolean;

  // Toast helpers
  showToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;

  // Auth (server-verified Supabase Auth session)
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;

  // Analytics tracking
  trackPropertyEvent: (propertyId: string, type: AnalyticsEventType) => void;

  // Student interactions
  toggleSaved: (propertyId: string) => void;
  markViewed: (propertyId: string) => void;
  updateStudentProfile: (updates: Partial<Student>) => void;
  sendEnquiry: (payload: {
    propertyId: string;
    roomTypeLabel: string;
    preferredMoveInDate: string;
    message: string;
  }) => Enquiry | null;
  submitReview: (payload: {
    propertyId: string;
    rating: number;
    comment: string;
    roomContext?: string;
  }) => void;
  replyToReview: (propertyId: string, reviewId: string, message: string) => void;
  submitReport: (payload: {
    propertyId: string;
    reason: string;
    details: string;
  }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;

  // Owner management
  addProperty: (
    property: Omit<
      Property,
      "id" | "slug" | "createdAt" | "viewsCount" | "enquiriesCount" | "rating" | "reviewsCount" | "reviews" | "dataSource"
    >
  ) => Property;
  updateProperty: (id: string, updates: Partial<Property>) => void;
  updateAvailability: (id: string, availableBeds: number) => void;
  setListingStatus: (id: string, status: ListingStatus) => void;
  updateEnquiryStatus: (id: string, status: EnquiryStatus, note?: string) => void;
  updateOwnerProfile: (ownerId: string, updates: Partial<Owner>) => void;

  // Admin management
  verifyProperty: (id: string, status: VerificationStatus, note?: string) => void;
  deleteProperty: (id: string) => void;
  setOwnerStatus: (ownerId: string, status: Owner["status"]) => void;
  setStudentStatus: (studentId: string, status: "active" | "suspended") => void;
  updateReportStatus: (id: string, status: ReportStatus) => void;
  addLocation: (loc: Omit<LocationRecord, "id">) => void;
  toggleLocationActive: (id: string) => void;
}

const STORAGE_KEY = "kovai_pg_demo_state_v2";

const DEFAULT_SESSION: AuthSession = {
  isAuthenticated: false,
  role: "student",
  userId: DEMO_CURRENT_STUDENT.id,
  name: DEMO_CURRENT_STUDENT.name,
  email: DEMO_CURRENT_STUDENT.email,
};

const EMPTY_OWNER_PROFILE: Owner = {
  id: "",
  name: "Property Owner",
  email: "",
  maskedPhone: "+91 ••••• ••000",
  whatsappRef: "",
  verified: false,
  memberSince: new Date().toISOString().slice(0, 10),
  responseTimeLabel: "New host",
  responseRatePercent: 100,
  propertiesCount: 0,
  status: "active",
};

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [properties, setProperties] = useState<Property[]>(DEMO_PROPERTIES);
  const [owners, setOwners] = useState<Owner[]>(DEMO_OWNERS);
  const [students, setStudents] = useState<Student[]>(
    DEMO_STUDENTS.map((s) => ({ ...s, status: s.status ?? "active" }))
  );
  const [currentStudent, setCurrentStudent] = useState<Student>({
    ...DEMO_CURRENT_STUDENT,
    status: "active",
  });
  const [currentOwner, setCurrentOwner] = useState<Owner>(EMPTY_OWNER_PROFILE);
  const [locations, setLocations] = useState<LocationRecord[]>(DEMO_LOCATIONS);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [availabilityLogs, setAvailabilityLogs] = useState<AvailabilityUpdate[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<PropertyAnalyticsEvent[]>([]);
  const [session, setSession] = useState<AuthSession>(DEFAULT_SESSION);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);

  const clearPrivateState = useCallback(() => {
    setSession(DEFAULT_SESSION);
    setCurrentStudent({ ...DEMO_CURRENT_STUDENT, status: "active" });
    setCurrentOwner(EMPTY_OWNER_PROFILE);
    setSavedIds([]);
    setEnquiries([]);
    setReports([]);
    setNotifications([]);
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

        setSession({
          isAuthenticated: true,
          role,
          userId: user.id,
          name,
          email,
        });

        // Load role-scoped private data only after verified server getUser()
        if (role === "admin") {
          const admRes = await fetch("/api/admin/overview", { cache: "no-store" });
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
          const fallbackOwner: Owner = {
            ...EMPTY_OWNER_PROFILE,
            id: user.id,
            name,
            email,
          };
          const ownRes = await fetch("/api/owner/me", { cache: "no-store" });
          if (ownRes.ok && !isCancelled()) {
            const own = (await ownRes.json()) as {
              owner?: Owner | null;
              properties?: Property[];
              enquiries?: Enquiry[];
              notifications?: NotificationItem[];
            };
            if (own.owner) {
              setCurrentOwner(own.owner);
            } else {
              // Recover Neon owner profile automatically if missing
              const recRes = await fetch("/api/auth/profile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
              }).catch(() => null);
              if (recRes && recRes.ok && !isCancelled()) {
                const rec = (await recRes.json()) as { owner?: Owner };
                setCurrentOwner(rec.owner ?? fallbackOwner);
              } else if (!isCancelled()) {
                setCurrentOwner(fallbackOwner);
              }
            }
            if (own.properties && own.properties.length > 0) {
              setProperties((prev) => {
                const byId = new Map(prev.map((p) => [p.id, p]));
                for (const op of own.properties!) byId.set(op.id, op);
                return Array.from(byId.values());
              });
            }
            if (own.enquiries) setEnquiries(own.enquiries);
            if (own.notifications) setNotifications(own.notifications);
          } else if (!isCancelled()) {
            setCurrentOwner(fallbackOwner);
          }
        } else {
          const fallbackStudent: Student = {
            id: user.id,
            name,
            email,
            requiredFacilities: [],
            enquiriesCount: 0,
            joinedAt: new Date().toISOString().slice(0, 10),
            status: "active",
          };
          const stuRes = await fetch("/api/student/me", { cache: "no-store" });
          if (stuRes.ok && !isCancelled()) {
            const stu = (await stuRes.json()) as {
              student?: Student | null;
              enquiries?: Enquiry[];
              savedIds?: string[];
              notifications?: NotificationItem[];
            };
            if (stu.student) {
              setCurrentStudent(stu.student);
            } else {
              // Recover Neon student profile automatically if missing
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
            if (stu.enquiries) setEnquiries(stu.enquiries);
            if (stu.savedIds) setSavedIds(stu.savedIds);
            if (stu.notifications) setNotifications(stu.notifications);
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

  // Restore non-sensitive recently-viewed IDs locally; verify auth strictly via Supabase Auth server check.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{ recentlyViewedIds: string[] }>;
        if (parsed.recentlyViewedIds) setRecentlyViewedIds(parsed.recentlyViewedIds);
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
      // 1. Public marketplace data (no PII)
      try {
        const res = await fetch("/api/marketplace", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            properties?: Property[];
            owners?: Owner[];
            locations?: LocationRecord[];
          };
          if (!cancelled) {
            if (data.properties && data.properties.length > 0) setProperties(data.properties);
            if (data.owners && data.owners.length > 0) setOwners(data.owners);
            if (data.locations && data.locations.length > 0) setLocations(data.locations);
            setDbConnected(true);
          }
        }
      } catch {
        if (!cancelled) setDbConnected(false);
      }

      // 2. Server-verified Supabase Auth session (NEVER trust localStorage roles)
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

    hydrate();

    const listener = supabase?.auth.onAuthStateChange((event, nextSession) => {
      if (event === "SIGNED_OUT" || !nextSession?.user) {
        lastUserId = null;
        clearPrivateState();
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        // Avoid redundant re-hydration for identical user during mount, while syncing cross-tab sign-ins & profile edits
        if (event === "SIGNED_IN" && lastUserId === nextSession.user.id) return;
        lastUserId = nextSession.user.id;
        if (supabase) {
          void hydrateAuthenticatedUser(supabase, () => cancelled);
        }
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
  }, [clearPrivateState, hydrateAuthenticatedUser]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      // Only store non-sensitive browsing convenience list locally (NEVER auth/role/PII)
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ recentlyViewedIds }));
    } catch {
      // Ignore storage quota issues
    }
  }, [isHydrated, recentlyViewedIds]);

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

  const trackPropertyEvent = useCallback((propertyId: string, type: AnalyticsEventType) => {
    const now = new Date().toISOString();
    setAnalyticsEvents((prev) => [
      { id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, propertyId, type, timestamp: now },
      ...prev.slice(0, 199),
    ]);

    setProperties((prev) =>
      prev.map((p) => {
        if (p.id !== propertyId) return p;
        switch (type) {
          case "PROPERTY_VIEW":
            return { ...p, viewsCount: p.viewsCount + 1 };
          case "PROPERTY_SAVE":
            return { ...p, savesCount: (p.savesCount ?? 0) + 1 };
          case "WHATSAPP_CLICK":
            return {
              ...p,
              whatsappClicksCount: (p.whatsappClicksCount ?? 0) + 1,
              contactClicksCount: (p.contactClicksCount ?? 0) + 1,
            };
          case "PHONE_CLICK":
            return {
              ...p,
              phoneClicksCount: (p.phoneClicksCount ?? 0) + 1,
              contactClicksCount: (p.contactClicksCount ?? 0) + 1,
            };
          case "DIRECTIONS_CLICK":
            return { ...p, directionsClicksCount: (p.directionsClicksCount ?? 0) + 1 };
          default:
            return p;
        }
      })
    );

    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId, type }),
    }).catch(() => {});
  }, []);

  const toggleSaved = useCallback(
    (propertyId: string) => {
      setSavedIds((prev) => {
        const exists = prev.includes(propertyId);
        const prop = properties.find((p) => p.id === propertyId);
        fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ propertyId, saved: !exists }),
        }).catch(() => {});
        if (exists) {
          showToast({
            title: "Removed from Saved PGs",
            description: prop ? `${prop.name} removed.` : undefined,
            variant: "default",
          });
          return prev.filter((id) => id !== propertyId);
        }
        trackPropertyEvent(propertyId, "PROPERTY_SAVE");
        showToast({
          title: "Saved property",
          description: prop ? `${prop.name} added to your shortlist.` : undefined,
          variant: "success",
        });
        return [propertyId, ...prev];
      });
    },
    [properties, showToast, trackPropertyEvent]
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
    (updates: Partial<Student>) => {
      setCurrentStudent((prev) => ({ ...prev, ...updates }));
      setStudents((prev) =>
        prev.map((s) => (s.id === currentStudent.id ? { ...s, ...updates } : s))
      );
      showToast({ title: "Saved", description: "Your profile and preferences have been updated.", variant: "success" });
    },
    [currentStudent.id, showToast]
  );

  const sendEnquiry = useCallback(
    (payload: {
      propertyId: string;
      roomTypeLabel: string;
      preferredMoveInDate: string;
      message: string;
    }): Enquiry | null => {
      const property = properties.find((p) => p.id === payload.propertyId);
      if (!property) return null;
      const now = new Date().toISOString();
      const owner = owners.find((o) => o.id === property.ownerId);
      const newEnquiry: Enquiry = {
        id: `enq-${Date.now()}`,
        propertyId: property.id,
        propertyName: property.name,
        propertyArea: property.location.area,
        studentId: currentStudent.id,
        studentName: currentStudent.name,
        studentEmail: currentStudent.email,
        ownerId: property.ownerId,
        roomTypeLabel: payload.roomTypeLabel,
        preferredMoveInDate: payload.preferredMoveInDate,
        message: payload.message,
        status: "sent",
        createdAt: now,
        updatedAt: now,
        timeline: [
          {
            status: "sent",
            timestamp: now,
            note: `Enquiry sent to ${owner?.name ?? "property owner"}`,
          },
        ],
      };

      setEnquiries((prev) => [newEnquiry, ...prev]);
      setProperties((prev) =>
        prev.map((p) => (p.id === property.id ? { ...p, enquiriesCount: p.enquiriesCount + 1 } : p))
      );
      trackPropertyEvent(property.id, "ENQUIRY_SENT");
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          role: "owner",
          kind: "enquiry",
          title: "New student enquiry received",
          description: `${currentStudent.name} enquired about ${payload.roomTypeLabel} at ${property.name}.`,
          href: "/owner/enquiries",
          createdAt: now,
          read: false,
        },
        ...prev,
      ]);
      showToast({
        title: "Your enquiry has been sent.",
        description: "The property owner can now view and respond to your enquiry.",
        variant: "success",
      });
      fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          roomTypeLabel: payload.roomTypeLabel,
          preferredMoveInDate: payload.preferredMoveInDate,
          message: payload.message,
        }),
      }).catch(() => {});
      return newEnquiry;
    },
    [properties, owners, currentStudent, showToast, trackPropertyEvent]
  );

  const submitReview = useCallback(
    (payload: { propertyId: string; rating: number; comment: string; roomContext?: string }) => {
      const now = new Date().toISOString().slice(0, 10);
      const newReview: Review = {
        id: `rev-${Date.now()}`,
        propertyId: payload.propertyId,
        studentName: currentStudent.name,
        college: currentStudent.collegeId ? "Verified student" : "Student",
        rating: payload.rating,
        comment: payload.comment.trim(),
        roomContext: payload.roomContext,
        stayedDuration: "Verified enquiry",
        createdAt: now,
      };
      setProperties((prev) =>
        prev.map((p) => {
          if (p.id !== payload.propertyId) return p;
          const nextReviews = [newReview, ...p.reviews];
          const avg = nextReviews.reduce((sum, r) => sum + r.rating, 0) / nextReviews.length;
          return {
            ...p,
            reviews: nextReviews,
            reviewsCount: nextReviews.length,
            rating: Math.round(avg * 10) / 10,
          };
        })
      );
      showToast({ title: "Review posted", description: "Thank you for helping fellow students.", variant: "success" });
      fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          id: newReview.id,
          propertyId: payload.propertyId,
          studentName: newReview.studentName,
          college: newReview.college,
          rating: payload.rating,
          comment: payload.comment.trim(),
          roomContext: payload.roomContext,
        }),
      }).catch(() => {});
    },
    [currentStudent, showToast]
  );

  const replyToReview = useCallback(
    (propertyId: string, reviewId: string, message: string) => {
      const now = new Date().toISOString().slice(0, 10);
      setProperties((prev) =>
        prev.map((p) => {
          if (p.id !== propertyId) return p;
          return {
            ...p,
            reviews: p.reviews.map((r) =>
              r.id === reviewId ? { ...r, ownerReply: { message: message.trim(), repliedAt: now } } : r
            ),
          };
        })
      );
      showToast({ title: "Owner reply posted", variant: "success" });
      fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reply", reviewId, message: message.trim() }),
      }).catch(() => {});
    },
    [showToast]
  );

  const submitReport = useCallback(
    (payload: { propertyId: string; reason: string; details: string }) => {
      const prop = properties.find((p) => p.id === payload.propertyId);
      if (!prop) return;
      const newReport: ListingReport = {
        id: `rep-${Date.now()}`,
        propertyId: prop.id,
        propertyName: prop.name,
        area: prop.location.area,
        reportedBy: session.isAuthenticated ? session.name : "Student user",
        reason: payload.reason,
        details: payload.details.trim() || "Flagged via property details page.",
        status: "open",
        createdAt: new Date().toISOString(),
      };
      setReports((prev) => [newReport, ...prev]);
      showToast({
        title: "Listing reported",
        description: "Our admin team has received your report and will review it shortly.",
        variant: "success",
      });
      fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newReport),
      }).catch(() => {});
    },
    [properties, session, showToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(
    (role: UserRole) => {
      setNotifications((prev) => prev.map((n) => (n.role === role ? { ...n, read: true } : n)));
      showToast({ title: "All notifications marked read", variant: "default" });
    },
    [showToast]
  );

  const addProperty: MarketplaceContextValue["addProperty"] = useCallback(
    (payload) => {
      const slug = `${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`;
      const newProperty: Property = {
        ...payload,
        id: `prop-${Date.now().toString(36)}`,
        slug,
        createdAt: new Date().toISOString(),
        viewsCount: 0,
        savesCount: 0,
        enquiriesCount: 0,
        contactClicksCount: 0,
        whatsappClicksCount: 0,
        phoneClicksCount: 0,
        directionsClicksCount: 0,
        rating: null,
        reviewsCount: 0,
        reviews: [],
        verificationStatus: "pending",
        dataSource: "demo",
      };
      setProperties((prev) => [newProperty, ...prev]);
      showToast({
        title: "Submitted for verification",
        description: `${newProperty.name} is now in the admin verification queue.`,
        variant: "success",
      });
      fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProperty),
      }).catch(() => {});
      return newProperty;
    },
    [showToast]
  );

  const updateProperty = useCallback(
    (id: string, updates: Partial<Property>) => {
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
      showToast({ title: "Property updated", description: "Changes saved successfully.", variant: "success" });
    },
    [showToast]
  );

  const updateAvailability = useCallback(
    (id: string, availableBeds: number) => {
      const clamped = Math.max(0, availableBeds);
      const now = new Date().toISOString();
      const target = properties.find((p) => p.id === id);
      const wasFull = target?.availability.status === "full" || target?.availability.availableBeds === 0;

      if (target) {
        setAvailabilityLogs((prev) => [
          {
            id: `avail-${Date.now()}`,
            propertyId: id,
            previousBeds: target.availability.availableBeds,
            newBeds: clamped,
            updatedAt: now,
            updatedBy: "owner",
          },
          ...prev.slice(0, 99),
        ]);
      }

      setProperties((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const total = Math.max(p.availability.totalBeds, clamped);
          const status = clamped === 0 ? "full" : clamped <= 2 ? "limited" : "available";
          return {
            ...p,
            availability: {
              ...p.availability,
              totalBeds: total,
              availableBeds: clamped,
              status,
              lastUpdatedAt: now,
              updatedBy: "owner",
            },
            listingStatus: clamped === 0 ? "full" : p.listingStatus === "full" ? "active" : p.listingStatus,
          };
        })
      );

      if (target && wasFull && clamped > 0 && savedIds.includes(id)) {
        setNotifications((prev) => [
          {
            id: `notif-avail-${Date.now()}`,
            role: "student",
            kind: "availability_alert",
            title: "A PG you saved is now available.",
            description: `${target.name} in ${target.location.area} now has ${clamped} open ${clamped === 1 ? "bed" : "beds"}.`,
            href: `/property/${id}`,
            createdAt: now,
            read: false,
          },
          ...prev,
        ]);
      }

      showToast({
        title: "Availability updated",
        description:
          clamped === 0
            ? "Marked as full."
            : `Last updated just now (${clamped} ${clamped === 1 ? "bed" : "beds"} available).`,
        variant: "success",
      });
      fetch(`/api/properties/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availableBeds: clamped }),
      }).catch(() => {});
    },
    [properties, savedIds, showToast]
  );

  const setListingStatus = useCallback(
    (id: string, status: ListingStatus) => {
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, listingStatus: status } : p)));
      showToast({
        title: `Listing marked ${status}`,
        description:
          status === "paused" || status === "suspended"
            ? "Hidden from public search results."
            : undefined,
        variant: status === "suspended" ? "warning" : "default",
      });
      fetch(`/api/properties/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingStatus: status }),
      }).catch(() => {});
    },
    [showToast]
  );

  const updateEnquiryStatus = useCallback(
    (id: string, status: EnquiryStatus, note?: string) => {
      const now = new Date().toISOString();
      const target = enquiries.find((e) => e.id === id);
      setEnquiries((prev) =>
        prev.map((e) => {
          if (e.id !== id) return e;
          return {
            ...e,
            status,
            updatedAt: now,
            timeline: [
              ...e.timeline,
              {
                status,
                timestamp: now,
                note: note ?? `Status updated to ${status}`,
              },
            ],
          };
        })
      );
      if (target && status === "contacted") {
        setNotifications((prev) => [
          {
            id: `notif-enq-${Date.now()}`,
            role: "student",
            kind: "enquiry",
            title: "Property owner contacted you",
            description: `Your enquiry for ${target.propertyName} was marked contacted.`,
            href: "/student/enquiries",
            createdAt: now,
            read: false,
          },
          ...prev,
        ]);
      }
      showToast({ title: `Enquiry marked ${status}`, variant: "success" });
      fetch(`/api/enquiries/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note }),
      }).catch(() => {});
    },
    [enquiries, showToast]
  );

  const updateOwnerProfile = useCallback(
    (ownerId: string, updates: Partial<Owner>) => {
      setOwners((prev) => prev.map((o) => (o.id === ownerId ? { ...o, ...updates } : o)));
      setCurrentOwner((prev) => (prev.id === ownerId ? { ...prev, ...updates } : prev));
      showToast({ title: "Owner profile updated", variant: "success" });
    },
    [showToast]
  );

  const verifyProperty = useCallback(
    (id: string, status: VerificationStatus, note?: string) => {
      setProperties((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, verificationStatus: status, verificationNote: note } : p
        )
      );
      const label =
        status === "verified"
          ? "Property verified"
          : status === "changes_requested"
            ? "Changes required"
            : status === "rejected"
              ? "Property rejected"
              : "Moved to pending";
      showToast({ title: label, description: note, variant: status === "verified" ? "success" : "warning" });
      fetch(`/api/properties/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationStatus: status, verificationNote: note }),
      }).catch(() => {});
    },
    [showToast]
  );

  const deleteProperty = useCallback(
    (id: string) => {
      setProperties((prev) => prev.filter((p) => p.id !== id));
      showToast({ title: "Listing removed", variant: "danger" });
      fetch(`/api/properties/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    },
    [showToast]
  );

  const setOwnerStatus = useCallback(
    (ownerId: string, status: Owner["status"]) => {
      setOwners((prev) => prev.map((o) => (o.id === ownerId ? { ...o, status } : o)));
      showToast({ title: `Owner account ${status}`, variant: status === "suspended" ? "warning" : "success" });
    },
    [showToast]
  );

  const setStudentStatus = useCallback(
    (studentId: string, status: "active" | "suspended") => {
      setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, status } : s)));
      showToast({ title: `Student account ${status}`, variant: status === "suspended" ? "warning" : "success" });
    },
    [showToast]
  );

  const updateReportStatus = useCallback(
    (id: string, status: ReportStatus) => {
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      showToast({ title: `Report marked ${status}`, variant: "success" });
      fetch(`/api/reports/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }).catch(() => {});
    },
    [showToast]
  );

  const addLocation = useCallback(
    (loc: Omit<LocationRecord, "id">) => {
      const newLoc: LocationRecord = {
        ...loc,
        id: `loc-${Date.now().toString(36)}`,
      };
      setLocations((prev) => [...prev, newLoc]);
      showToast({ title: "Location added", description: `${loc.name} is now available in search.`, variant: "success" });
      fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLoc),
      }).catch(() => {});
    },
    [showToast]
  );

  const toggleLocationActive = useCallback(
    (id: string) => {
      setLocations((prev) =>
        prev.map((l) => {
          if (l.id !== id) return l;
          fetch(`/api/locations/${encodeURIComponent(id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ active: !l.active }),
          }).catch(() => {});
          return { ...l, active: !l.active };
        })
      );
      showToast({ title: "Location status updated", variant: "default" });
    },
    [showToast]
  );

  return (
    <MarketplaceContext.Provider
      value={{
        properties,
        owners,
        students,
        currentStudent,
        currentOwner,
        locations,
        enquiries,
        reports,
        notifications,
        savedIds,
        recentlyViewedIds,
        availabilityLogs,
        analyticsEvents,
        session,
        toasts,
        isHydrated,
        dbConnected,
        showToast,
        dismissToast,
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
