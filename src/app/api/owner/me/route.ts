import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireActiveAccount, requireRole } from "@/lib/auth-server";
import {
  mapEnquiryFromDb,
  mapNotificationFromDb,
  mapOwnerFromDb,
  mapPropertyFromDb,
} from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

const ownerProfilePatchSchema = z.object({
  name: z.string().trim().min(2, "Enter your display name.").max(120).optional(),
  bio: z.string().trim().max(500, "Bio must be under 500 characters.").nullable().optional(),
  area: z.string().trim().max(80, "Area must be under 80 characters.").nullable().optional(),
  responseTimeLabel: z.string().trim().min(2).max(60).optional(),
});

export async function GET() {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const isAdmin = auth.ctx.role === "admin";
    const ownerFilter = isAdmin ? {} : { ownerId: auth.ctx.user.id };
    const notifFilter = isAdmin
      ? { role: "owner" as const }
      : { recipientId: auth.ctx.user.id };

    const unreadWhere = { ...notifFilter, read: false };

    const [owner, properties, enquiries, notifications, unreadCount, unreadEnquiryCount] =
      await Promise.all([
        prisma.owner.findUnique({
          where: { id: auth.ctx.user.id },
          include: { _count: { select: { properties: true } } },
        }),
        prisma.property.findMany({
          where: ownerFilter,
          include: {
            rooms: true,
            images: true,
            nearbyColleges: { include: { college: true } },
            reviews: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.enquiry.findMany({
          where: ownerFilter,
          include: { timeline: true, student: { select: { phone: true } } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.notification.findMany({
          where: notifFilter,
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
        prisma.notification.count({ where: unreadWhere }),
        prisma.notification.count({ where: { ...unreadWhere, kind: "enquiry" } }),
      ]);

    return privateJson({
      owner: owner ? mapOwnerFromDb(owner) : null,
      properties: properties.map(mapPropertyFromDb),
      enquiries: enquiries.map(mapEnquiryFromDb),
      notifications: notifications.map(mapNotificationFromDb),
      unreadCount,
      unreadEnquiryCount,
    });
  } catch (err) {
    return handleApiError("GET /api/owner/me", err);
  }
}

/**
 * Updates only the authenticated Owner's own editable profile fields.
 * Never allows changing email, verified status, account status, or another owner's profile.
 */
export async function PATCH(request: Request) {
  const limited = checkRateLimit(request, "owner:profile:update", 20, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = ownerProfilePatchSchema.safeParse(raw);
    if (!parsed.success) {
      const firstErr =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Invalid profile details.";
      return privateJson({ error: firstErr }, { status: 400 });
    }

    const prisma = await getDb();
    const existing = await prisma.owner.findUnique({
      where: { id: auth.ctx.user.id },
      select: { id: true, status: true },
    });
    if (!existing) {
      return privateJson(
        { error: "Your Owner account is not fully provisioned." },
        { status: 403 }
      );
    }
    if (existing.status === "suspended") {
      return privateJson(
        { error: "This owner account is currently suspended." },
        { status: 403 }
      );
    }

    const data: {
      name?: string;
      bio?: string | null;
      area?: string | null;
      responseTimeLabel?: string;
    } = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.bio !== undefined) data.bio = parsed.data.bio?.trim() || null;
    if (parsed.data.area !== undefined) data.area = parsed.data.area?.trim() || null;
    if (parsed.data.responseTimeLabel !== undefined) {
      data.responseTimeLabel = parsed.data.responseTimeLabel;
    }

    const updated = await prisma.owner.update({
      where: { id: auth.ctx.user.id },
      data,
      include: { _count: { select: { properties: true } } },
    });

    return privateJson({ owner: mapOwnerFromDb(updated) });
  } catch (err) {
    return handleApiError("PATCH /api/owner/me", err);
  }
}
