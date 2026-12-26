import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { reportCreateSchema } from "@/lib/validation";
import { mapReportFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reports:create", 5, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = reportCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson(
        { error: "Invalid report details.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const prisma = await getDb();
    const prop = await prisma.property.findUnique({
      where: { id: parsed.data.propertyId },
      select: {
        id: true,
        name: true,
        area: true,
        verificationStatus: true,
        listingStatus: true,
      },
    });
    if (
      !prop ||
      prop.verificationStatus !== "verified" ||
      (prop.listingStatus !== "active" && prop.listingStatus !== "full")
    ) {
      return privateJson({ error: "Property not found." }, { status: 404 });
    }

    const reporterId = auth.ctx.user.id;
    const recentDup = await prisma.listingReport.findFirst({
      where: {
        reporterId,
        propertyId: prop.id,
        createdAt: { gte: new Date(Date.now() - 60 * 60_000) },
      },
      select: { id: true },
    });
    if (recentDup) {
      return privateJson(
        { error: "You already submitted a report for this listing recently." },
        { status: 409 }
      );
    }

    const reportedBy = auth.ctx.user.email ? `User (${auth.ctx.role})` : `Account ${reporterId.slice(0, 8)}`;

    const created = await prisma.$transaction(async (tx) => {
      const rep = await tx.listingReport.create({
        data: {
          id: safeId("rep"),
          propertyId: prop.id,
          propertyName: prop.name,
          area: prop.area,
          reporterId,
          reportedBy,
          reason: parsed.data.reason,
          details: parsed.data.details.trim() || "Flagged via property details page.",
          status: "open",
        },
      });

      await tx.notification.create({
        data: {
          id: safeId("notif-rep"),
          role: "admin",
          kind: "system",
          title: "New listing report received",
          description: `${prop.name}: ${parsed.data.reason}`,
          href: "/admin/reports",
          read: false,
        },
      });

      return rep;
    });

    return privateJson(mapReportFromDb(created), { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/reports", err);
  }
}
