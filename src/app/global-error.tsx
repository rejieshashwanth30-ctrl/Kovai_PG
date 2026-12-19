"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "Inter, system-ui, sans-serif", margin: 0, background: "#ffffff", color: "#0f172a" }}>
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px", textAlign: "center" }}>
          <h1 style={{ fontSize: "20px", fontWeight: 600, margin: 0 }}>Something went wrong</h1>
          <p style={{ fontSize: "14px", color: "#64748b", marginTop: "8px", maxWidth: "360px" }}>
            We couldn&apos;t load Kovai PG right now. Please reload the page to try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: "20px", padding: "10px 18px", borderRadius: "8px", border: "none", background: "#2442AD", color: "#ffffff", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
