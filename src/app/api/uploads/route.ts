import crypto from "node:crypto";
import { requireActiveAccount } from "@/lib/auth-server";
import { createClient } from "@/utils/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, privateJson } from "@/lib/api-error";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

const EXT_TO_CONTENT_TYPE: Record<"jpg" | "png" | "webp", string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Validates actual file magic bytes (never trusts browser filename/extension or Content-Type header alone).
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

  // Enforces active, provisioned Owner record (or Admin)
  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return privateJson({ error: "No image file provided." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return privateJson({ error: "Image must be under 5 MB." }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return privateJson({ error: "Only JPEG, PNG, and WebP images are allowed." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const realExt = detectImageType(buffer);
    if (!realExt) {
      return privateJson({ error: "Uploaded file contents are not a valid image." }, { status: 400 });
    }

    // Derive stored Content-Type strictly from verified magic bytes, not client-supplied file.type
    const verifiedContentType = EXT_TO_CONTENT_TYPE[realExt];
    const objectPath = `${auth.ctx.user.id}/${crypto.randomUUID()}.${realExt}`;
    const supabase = await createClient();
    const { error: uploadError } = await supabase.storage
      .from("property-images")
      .upload(objectPath, buffer, {
        contentType: verifiedContentType,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase Storage upload failed:", uploadError.name);
      return privateJson(
        { error: "Image storage bucket is not configured or denied upload." },
        { status: 503 }
      );
    }

    const { data } = supabase.storage.from("property-images").getPublicUrl(objectPath);
    return privateJson({ url: data.publicUrl, path: objectPath }, { status: 201 });
  } catch (err) {
    return handleApiError("POST /api/uploads", err, "Upload failed. Please try again.");
  }
}
