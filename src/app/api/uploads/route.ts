import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/utils/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Validates actual file magic bytes (never trusts browser filename/extension alone).
 */
function detectImageType(buffer: Buffer): "jpg" | "png" | "webp" | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "uploads:image", 15, 60_000);
  if (limited) return limited;

  const auth = await requireRole(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be under 5 MB." }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json({ error: "Only JPEG, PNG, and WebP images are allowed." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const realExt = detectImageType(buffer);
    if (!realExt) {
      return NextResponse.json({ error: "Uploaded file contents are not a valid image." }, { status: 400 });
    }

    const objectPath = `${auth.ctx.user.id}/${crypto.randomUUID()}.${realExt}`;
    const supabase = await createClient();
    const { error: uploadError } = await supabase.storage
      .from("property-images")
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase Storage upload failed:", uploadError.message);
      return NextResponse.json(
        { error: "Image storage bucket is not configured or denied upload." },
        { status: 503 }
      );
    }

    const { data } = supabase.storage.from("property-images").getPublicUrl(objectPath);
    return NextResponse.json({ url: data.publicUrl, path: objectPath }, { status: 201 });
  } catch (err) {
    console.error("POST /api/uploads failed:", err);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
