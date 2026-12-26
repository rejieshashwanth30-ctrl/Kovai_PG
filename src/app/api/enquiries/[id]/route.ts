import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { enquiryPatchSchema } from "@/lib/validation";
import { mapEnquiryFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";

type Params = Promise<{ id: string }>;

const ALLOWED_TRANSITIONS: Record<string, Set<string>> = {
  sent: new Set(["sent", "viewed", "contacted", "closed"]),
  viewed: new Set(["viewed", "contacted", "closed"]),
  contacted: new Set(["contacted", "closed"]),
  closed: new Set(["closed"]),
};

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
  const limited = checkRateLimit(request, "enquiries:update", 30, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = enquiryPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid status update." }, { status: 400 });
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
      return privateJson({ error: "Enquiry not found." }, { status: 404 });
    }

    // Strict IDOR protection: Owner can only update enquiries for their own properties
    if (auth.ctx.role !== "admin" && existing.ownerId !== auth.ctx.user.id) {
      return privateJson({ error: "Forbidden." }, { status: 403 });
    }

    const allowedNext = ALLOWED_TRANSITIONS[existing.status] ?? new Set();
    if (!allowedNext.has(parsed.data.status)) {
      return privateJson(
        { error: `Cannot move enquiry from '${existing.status}' back to '${parsed.data.status}'.` },
        { status: 400 }
      );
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
        include: { timeline: true, student: { select: { phone: true } } },
      });

      if (notifCopy) {
        await tx.notification.create({
          data: {
            id: safeId("notif-stu-enq"),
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

    return privateJson(mapEnquiryFromDb(updated));
  } catch (err) {
    return handleApiError("PATCH /api/enquiries/[id]", err);
  }
}
