import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { propertyVerifySchema } from "@/lib/validation";
import { mapPropertyFromDb } from "@/lib/prisma-mappers";

export async function GET() {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const logs = await prisma.propertyVerification.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { property: { select: { name: true, area: true } } },
    });
    return NextResponse.json(
      {
        verifications: logs.map((l) => ({
          id: l.id,
          propertyId: l.propertyId,
          propertyName: l.property.name,
          area: l.property.area,
          adminId: l.adminId,
          status: l.status,
          notes: l.notes,
          createdAt: l.createdAt.toISOString(),
          updatedAt: l.updatedAt.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/properties/verify failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

/**
 * Admin-only auditable property verification endpoint.
 * Owners cannot verify their own listings.
 */
export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json();
    const parsed = propertyVerifySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid verification request.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const prisma = await getDb();
    const existing = await prisma.property.findUnique({ where: { id: parsed.data.propertyId } });
    if (!existing) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const prop = await tx.property.update({
        where: { id: existing.id },
        data: {
          verificationStatus: parsed.data.status,
          verificationNote: parsed.data.notes ?? null,
        },
        include: {
          rooms: true,
          images: true,
          nearbyColleges: { include: { college: true } },
          reviews: true,
        },
      });

      await tx.propertyVerification.create({
        data: {
          id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          propertyId: existing.id,
          adminId: auth.ctx.user.id,
          status: parsed.data.status,
          notes: parsed.data.notes ?? null,
        },
      });

      await tx.notification.create({
        data: {
          id: `notif-ver-${Date.now()}`,
          role: "owner",
          recipientId: existing.ownerId,
          kind: "verification",
          title:
            parsed.data.status === "verified"
              ? "Listing verified by Kovai PG"
              : parsed.data.status === "rejected"
                ? "Listing verification rejected"
                : "Changes requested on listing",
          description: `${existing.name}: ${parsed.data.notes || parsed.data.status.replace("_", " ")}`,
          href: `/owner/properties/${existing.id}`,
          read: false,
        },
      });

      return prop;
    });

    return NextResponse.json(
      { property: mapPropertyFromDb(updated) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("POST /api/properties/verify failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
