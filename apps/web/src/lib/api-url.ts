// Dependency-free so server code (sitemap, metadata) can use it without pulling in the axios client.

/** The public API, used by server-rendered SEO routes when no API URL is configured. */
export const PUBLIC_API_URL = "https://kotobamichi-api.012140.xyz/v1";

/** Trims trailing slashes and makes sure the URL ends in exactly one `/v1`. */
export function normalizeApiBaseUrl(raw: string) {
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

/** API base URL for server-only code. An unset or blank env falls back to the public API. */
export function getServerApiBaseUrl(env: string | undefined = process.env.NEXT_PUBLIC_API_URL) {
  const configured = env?.trim();
  return normalizeApiBaseUrl(configured ? configured : PUBLIC_API_URL);
}
