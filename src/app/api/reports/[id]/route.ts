import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth-server";
import { reportPatchSchema } from "@/lib/validation";
import { mapReportFromDb } from "@/lib/prisma-mappers";

type Params = Promise<{ id: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = reportPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid report status." }, { status: 400 });
    }

    const prisma = await getDb();
    const updated = await prisma.listingReport.update({
      where: { id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json(mapReportFromDb(updated));
  } catch (err) {
    console.error("PATCH /api/reports/[id] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
