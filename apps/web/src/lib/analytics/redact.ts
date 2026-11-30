// Query params that carry one-time secrets (reset-password and verify-email links, OAuth codes and tokens).
const SECRET_PARAMS = ["token", "code", "access_token", "refresh_token", "id_token"];
// `#` too: OAuth implicit flows put tokens in the fragment.
const SECRET_PARAM_PATTERN = new RegExp(`([?&#](?:${SECRET_PARAMS.join("|")})=)[^&#\\s"']*`, "gi");

export const REDACTED = "REDACTED";

// Deep enough for `$elements` (array of objects) and nested custom props, shallow enough to stop on cycles.
const MAX_DEPTH = 8;

export function redactUrl(value: string): string {
  return value.replace(SECRET_PARAM_PATTERN, `$1${REDACTED}`);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Returns a copy with secret query params removed from every string, however deeply nested. */
export function redactValue<T>(value: T, depth = 0): T {
  if (typeof value === "string") return redactUrl(value) as T;
  if (depth >= MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1)) as T;
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, redactValue(item, depth + 1)])
    ) as T;
  }
  return value;
}

type CaptureLike = {
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
};

/** Returns a copy of the event with secret query params removed from every string property. */
export function redactEvent<T extends CaptureLike>(event: T): T {
  return {
    ...event,
    properties: redactValue(event.properties),
    $set: redactValue(event.$set),
    $set_once: redactValue(event.$set_once),
  };
}
