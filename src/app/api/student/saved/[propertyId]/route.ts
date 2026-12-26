import { getDb } from "@/lib/db";
import { requireActiveAccount } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

type Params = Promise<{ propertyId: string }>;

export async function DELETE(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "student:saved:remove", 30, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { propertyId } = await params;
    if (!propertyId || propertyId.length > 80) {
      return privateJson({ error: "Invalid property ID." }, { status: 400 });
    }

    const prisma = await getDb();
    const studentId = auth.ctx.user.id;

    await prisma.$transaction(async (tx) => {
      const deleted = await tx.savedProperty.deleteMany({
        where: { studentId, propertyId },
      });

      if (deleted.count > 0) {
        const prop = await tx.property.findUnique({
          where: { id: propertyId },
          select: { id: true, savesCount: true },
        });
        if (prop) {
          await tx.property.update({
            where: { id: propertyId },
            data: { savesCount: Math.max(0, prop.savesCount - 1) },
          });
          await tx.propertyAnalyticsEvent.create({
            data: { propertyId, type: "PROPERTY_UNSAVE" },
          });
        }
      }
    });

    return privateJson({ ok: true, propertyId, saved: false });
  } catch (err) {
    return handleApiError("DELETE /api/student/saved/[propertyId]", err);
  }
}
