import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import {
  mapEnquiryFromDb,
  mapNotificationFromDb,
  mapStudentFromDb,
} from "@/lib/prisma-mappers";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const prisma = await getDb();
    const userId = auth.ctx.user.id;

    const [student, enquiries, saved, notifications] = await Promise.all([
      prisma.student.findUnique({ where: { id: userId } }),
      prisma.enquiry.findMany({
        where: { studentId: userId },
        include: { timeline: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.savedProperty.findMany({ where: { studentId: userId } }),
      prisma.notification.findMany({
        where: { role: "student" },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      student: student ? mapStudentFromDb(student) : null,
      enquiries: enquiries.map(mapEnquiryFromDb),
      savedIds: saved.map((s) => s.propertyId),
      notifications: notifications.map(mapNotificationFromDb),
    });
  } catch (err) {
    console.error("GET /api/student/me failed:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
