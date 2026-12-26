import { z } from "zod";
import { getDb } from "@/lib/db";
import { handleApiError, privateJson, safeId } from "@/lib/api-error";
import { checkRateLimit } from "@/lib/rate-limit";

const contactCreateSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120, "Name is too long."),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  topic: z.string().trim().min(2, "Please choose a topic.").max(80).default("General feedback"),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(2000, "Message cannot exceed 2,000 characters."),
});

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "contact:submit", 5, 60_000);
  if (limited) return limited;

  try {
    const raw = await request.json();
    const parsed = contactCreateSchema.safeParse(raw);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? "Please check your message details.";
      return privateJson({ error: firstError }, { status: 400 });
    }

    const prisma = await getDb();
    const id = safeId("msg");

    await prisma.$transaction(async (tx) => {
      await tx.contactMessage.create({
        data: {
          id,
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          topic: parsed.data.topic,
          message: parsed.data.message,
          status: "new",
        },
      });

      await tx.notification.create({
        data: {
          id: safeId("notif-contact"),
          role: "admin",
          kind: "system",
          title: "New contact message",
          description: `${parsed.data.name} (${parsed.data.topic}) submitted a support request.`,
          href: "/admin/messages",
          read: false,
        },
      });
    });

    return privateJson({ ok: true, id }, { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/contact", err);
  }
}
