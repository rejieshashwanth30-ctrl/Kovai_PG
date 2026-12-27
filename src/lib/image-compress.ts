const MAX_DIMENSION = 1600;
const COMPRESS_THRESHOLD_BYTES = 350 * 1024; // 350 KB
const TARGET_QUALITY = 0.82;

/**
 * Compresses large smartphone photos client-side before upload using Canvas.
 * Preserves original file when already small or when browser canvas encoding is unavailable.
 * Reduces owner upload latency and student mobile image bandwidth significantly.
 */
export async function compressPropertyImage(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    file.size <= COMPRESS_THRESHOLD_BYTES ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  ) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode_failed"));
        el.src = objectUrl;
      });

      const { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) return file;

      const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const outputMime = "image/webp";
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), outputMime, TARGET_QUALITY)
      );

      if (!blob || blob.size === 0 || blob.size >= file.size) {
        return file;
      }

      const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
      return new File([blob], `${baseName}.webp`, { type: outputMime });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}
