import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { reportPatchSchema } from "@/lib/validation";
import { mapReportFromDb } from "@/lib/prisma-mappers";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

type Params = Promise<{ id: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  const limited = checkRateLimit(request, "reports:update", 40, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = reportPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return privateJson({ error: "Invalid report status." }, { status: 400 });
    }

    const prisma = await getDb();
    const updated = await prisma.listingReport.update({
      where: { id },
      data: { status: parsed.data.status },
    });
    return privateJson(mapReportFromDb(updated));
  } catch (err) {
    return handleApiError("PATCH /api/reports/[id]", err);
  }
}
