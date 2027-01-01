"use client";

import { useEffect, useState } from "react";
import { Download, Printer, QrCode } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/language-context";

interface QrPayload {
  propertyId: string;
  slug: string;
  propertyName: string;
  area: string;
  primaryImageUrl: string | null;
  qrUrl: string;
  displayDomain: string;
  qrPngDataUrl: string;
  qrSvgDataUrl: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function QrStandeeModal({
  open,
  propertyId,
  onClose,
}: {
  open: boolean;
  propertyId: string | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [result, setResult] = useState<{
    forPropertyId: string;
    data: QrPayload | null;
    error: string;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);

  const activeResult = open && propertyId && result?.forPropertyId === propertyId ? result : null;
  const data = activeResult?.data ?? null;
  const error = activeResult?.error ?? "";
  const loading = Boolean(open && propertyId && !activeResult);

  useEffect(() => {
    if (!open || !propertyId) return;
    let cancelled = false;

    fetch(`/api/owner/properties/${encodeURIComponent(propertyId)}/qr?action=preview`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as QrPayload & { error?: string };
        if (!res.ok) throw new Error(json.error ?? t("qr.error"));
        return json;
      })
      .then((payload) => {
        if (!cancelled) {
          setResult({ forPropertyId: propertyId, data: payload, error: "" });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            forPropertyId: propertyId,
            data: null,
            error: err instanceof Error ? err.message : t("qr.error"),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, propertyId, t]);

  async function handleDownloadPng() {
    if (!data || downloading) return;
    setDownloading(true);
    try {
      // Log server-side QR_DOWNLOAD metric cleanly
      void fetch(`/api/owner/properties/${encodeURIComponent(data.propertyId)}/qr?action=download`, {
        cache: "no-store",
      }).catch(() => {});

      const canvas = document.createElement("canvas");
      const W = 1200;
      const H = 1680;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Crisp white printable background with subtle brand border
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, W - 72, H - 72);

      // Top brand band
      ctx.fillStyle = "#2442ad";
      ctx.fillRect(36, 36, W - 72, 18);

      const logo = await loadImage("/brand/kovaipg-logo.png");
      if (logo) {
        const logoH = 84;
        const logoW = Math.round((logo.width / Math.max(1, logo.height)) * logoH);
        ctx.drawImage(logo, Math.round((W - logoW) / 2), 92, logoW, logoH);
      } else {
        ctx.fillStyle = "#1e2939";
        ctx.font = "bold 56px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("KOVAI PG", W / 2, 152);
      }

      // Property title + area
      ctx.textAlign = "center";
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 52px Inter, system-ui, sans-serif";
      const safeName = data.propertyName.length > 34 ? `${data.propertyName.slice(0, 32)}…` : data.propertyName;
      ctx.fillText(safeName, W / 2, 268);

      ctx.fillStyle = "#475569";
      ctx.font = "500 32px Inter, system-ui, sans-serif";
      ctx.fillText(`${data.area}, Coimbatore`, W / 2, 320);

      // Optional photo frame if CORS allows, otherwise keep clean card spacing
      let qrTop = 430;
      if (data.primaryImageUrl) {
        const photo = await loadImage(data.primaryImageUrl);
        if (photo) {
          const boxW = 760;
          const boxH = 260;
          const boxX = (W - boxW) / 2;
          const boxY = 360;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, 24);
          ctx.clip();
          const scale = Math.max(boxW / photo.width, boxH / photo.height);
          const dw = photo.width * scale;
          const dh = photo.height * scale;
          ctx.drawImage(photo, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
          ctx.restore();
          qrTop = 690;
        }
      }

      // CTA headline above QR
      ctx.fillStyle = "#2442ad";
      ctx.font = "bold 40px Inter, system-ui, sans-serif";
      ctx.fillText(t("qr.scanToView"), W / 2, qrTop);

      // QR frame with generous quiet zone
      const qrImg = await loadImage(data.qrPngDataUrl);
      const qrSize = 560;
      const qrX = (W - qrSize) / 2;
      const qrY = qrTop + 44;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(qrX - 28, qrY - 28, qrSize + 56, qrSize + 56, 28);
      ctx.fill();
      ctx.stroke();
      if (qrImg) {
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      }

      // Footer copy
      const footerY = qrY + qrSize + 105;
      ctx.fillStyle = "#334155";
      ctx.font = "600 28px Inter, system-ui, sans-serif";
      ctx.fillText(t("qr.featuresLine"), W / 2, footerY);

      ctx.fillStyle = "#2442ad";
      ctx.font = "bold 34px Inter, system-ui, sans-serif";
      ctx.fillText(data.displayDomain, W / 2, footerY + 64);

      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = url;
      link.download = `kovaipg-${data.slug || data.propertyId}-standee.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("qr.title")}
      description={t("qr.standeeDescription")}
    >
      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-sm text-muted-foreground">
          <QrCode className="h-8 w-8 text-primary animate-pulse" aria-hidden="true" />
          <p>{t("qr.generating")}</p>
        </div>
      )}

      {error && !loading && (
        <p
          role="alert"
          className="rounded-lg border border-danger-border bg-danger-subtle px-4 py-3 text-xs font-medium text-danger"
        >
          {error}
        </p>
      )}

      {data && !loading && (
        <div className="space-y-4">
          <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
            <div className="h-2 bg-primary" aria-hidden="true" />
            <div className="flex flex-col items-center px-5 py-5 text-center space-y-3">
              <img
                src="/brand/kovaipg-logo.png"
                alt="Kovai PG"
                className="h-7 w-auto object-contain"
              />
              <div>
                <p className="text-base font-bold text-slate-900 leading-tight">
                  {data.propertyName}
                </p>
                <p className="text-xs text-slate-500">{data.area}, Coimbatore</p>
              </div>
              <p className="text-xs font-bold tracking-wide text-primary">
                {t("qr.scanToView")}
              </p>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <img
                  src={data.qrPngDataUrl}
                  alt={`QR code for ${data.propertyName} on Kovai PG`}
                  className="h-44 w-44 object-contain"
                />
              </div>
              <p className="text-[11px] font-medium text-slate-600 leading-snug">
                {t("qr.featuresLine")}
              </p>
              <p className="text-xs font-semibold text-primary">{data.displayDomain}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              type="button"
              className="flex-1 gap-1.5"
              loading={downloading}
              disabled={downloading}
              onClick={() => void handleDownloadPng()}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t("qr.downloadPng")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1 gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {t("qr.printStandee")}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
