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
    const notifScope = { role: "student" as const, recipientId: userId };

    const [student, enquiries, saved, notifications, unreadCount, unreadEnquiryCount] =
      await Promise.all([
        prisma.student.findUnique({ where: { id: userId } }),
        prisma.enquiry.findMany({
          where: { studentId: userId },
          include: { timeline: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.savedProperty.findMany({ where: { studentId: userId } }),
        prisma.notification.findMany({
          where: notifScope,
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
        prisma.notification.count({ where: { ...notifScope, read: false } }),
        prisma.notification.count({ where: { ...notifScope, kind: "enquiry", read: false } }),
      ]);

    return NextResponse.json(
      {
        student: student ? mapStudentFromDb(student) : null,
        enquiries: enquiries.map(mapEnquiryFromDb),
        savedIds: saved.map((s) => s.propertyId),
        notifications: notifications.map(mapNotificationFromDb),
        unreadCount,
        unreadEnquiryCount,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("GET /api/student/me failed:", err instanceof Error ? err.name : "ERROR");
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
