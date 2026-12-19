import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { enquiryPatchSchema } from "@/lib/validation";
import { mapEnquiryFromDb } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = enquiryPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status update." }, { status: 400 });
    }

    const prisma = await getDb();
    const existing = await prisma.enquiry.findUnique({ where: { id }, select: { ownerId: true } });
    if (!existing) {
      return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner can only update enquiries for their own properties
    if (auth.ctx.role !== "admin" && existing.ownerId !== auth.ctx.user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        status: parsed.data.status,
        timeline: {
          create: {
            status: parsed.data.status,
            note: parsed.data.note ?? `Status updated to ${parsed.data.status}`,
          },
        },
      },
      include: { timeline: true },
    });

    return NextResponse.json(mapEnquiryFromDb(updated));
  } catch (err) {
    console.error("PATCH /api/enquiries/[id] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
