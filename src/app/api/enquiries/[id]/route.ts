import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { enquiryPatchSchema } from "@/lib/validation";
import { mapEnquiryFromDb } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

function getStudentEnquiryNotificationCopy(
  status: "sent" | "viewed" | "contacted" | "closed",
  ownerName: string,
  propertyName: string,
  note?: string
): { title: string; description: string } | null {
  if (status === "sent") return null;
  if (status === "contacted") {
    return {
      title: "Owner responded",
      description: note?.trim()
        ? `${ownerName} responded for ${propertyName}: ${note.trim()}`
        : `${ownerName} responded to your enquiry for ${propertyName}.`,
    };
  }
  if (status === "viewed") {
    return {
      title: "Enquiry viewed",
      description: `${ownerName} viewed your enquiry for ${propertyName}.`,
    };
  }
  return {
    title: "Enquiry closed",
    description: note?.trim()
      ? `${ownerName} closed your enquiry for ${propertyName}: ${note.trim()}`
      : `${ownerName} updated your enquiry for ${propertyName} to closed.`,
  };
}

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
    const existing = await prisma.enquiry.findUnique({
      where: { id },
      select: {
        id: true,
        ownerId: true,
        studentId: true,
        propertyName: true,
        status: true,
        owner: { select: { name: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner can only update enquiries for their own properties
    if (auth.ctx.role !== "admin" && existing.ownerId !== auth.ctx.user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const shouldNotifyStudent =
      parsed.data.status !== existing.status || Boolean(parsed.data.note?.trim());
    const notifCopy = shouldNotifyStudent
      ? getStudentEnquiryNotificationCopy(
          parsed.data.status,
          existing.owner.name,
          existing.propertyName,
          parsed.data.note
        )
      : null;

    const updated = await prisma.$transaction(async (tx) => {
      const enq = await tx.enquiry.update({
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

      if (notifCopy) {
        await tx.notification.create({
          data: {
            id: `notif-stu-enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role: "student",
            recipientId: existing.studentId,
            kind: "enquiry",
            title: notifCopy.title,
            description: notifCopy.description,
            href: "/student/enquiries",
            read: false,
          },
        });
      }

      return enq;
    });

    return NextResponse.json(mapEnquiryFromDb(updated));
  } catch (err) {
    console.error("PATCH /api/enquiries/[id] failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
