"use client";

import { readLocaleCookie } from "@/lib/i18n/locale-cookie";
import { uiText } from "@/lib/i18n/ui-text";
import { useEffect, useState } from "react";
import { captureError } from "@/lib/analytics/posthog";

// Replaces the root layout when rendering fails, so it brings its own <html> and <body>.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale, setLocale] = useState<"en" | "si">("en");
  useEffect(() => {
    try {
      setLocale(readLocaleCookie(document.cookie) ?? "en");
    } catch {
      setLocale("en");
    }
    captureError(error, { digest: error.digest, boundary: "global" });
  }, [error]);

  return (
    <html lang={locale}>
      <body
        style={{
          minHeight: "100vh",
          margin: 0,
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#FAF8F5",
          color: "#1a1a1a",
        }}
      >
        <main style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 22, marginBottom: 8 }}>{uiText(locale, "Something went wrong")}</h1>
          <p style={{ marginBottom: 20, opacity: 0.7 }}>{uiText(locale, "The app hit an error. Please try again.")}</p>
          <button
            type="button"
            onClick={reset}
            style={{ padding: "10px 18px", borderRadius: 8, border: "1px solid #ccc", cursor: "pointer" }}
          >
            {uiText(locale, "Try again")}
          </button>
        </main>
      </body>
    </html>
  );
}
