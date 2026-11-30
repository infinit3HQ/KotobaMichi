"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Reads `?token=` once, then drops it from the address bar so it does not linger in
 * history, later analytics events or a copied link. The value stays in state for the page.
 */
export function useOneTimeToken(param = "token") {
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get(param) ?? "");

  useEffect(() => {
    if (!token) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has(param)) return;
    url.searchParams.delete(param);
    // Passing null lets Next.js sync its router to the cleaned URL.
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [token, param]);

  return token;
}
