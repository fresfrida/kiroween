/**
 * Same-origin / Referer allowlist for the serverless routes (R5-2).
 *
 * Goal: the public endpoints are usable FROM OUR OWN SITE only, not as a free
 * general-purpose proxy driven by a foreign page, a script or direct curl.
 *
 * Policy:
 *  - Same-origin requests (the request's `Origin` host equals the `Host` the
 *    request arrived on) are always allowed — that is the app's own fetch.
 *  - Extra origins come from the ALLOWED_ORIGINS env var (comma-separated,
 *    scheme+host, e.g. "https://myhorrordiary.vercel.app"); never hardcoded.
 *  - A request with NO Origin and NO Referer is allowed: browsers omit Origin
 *    on same-origin GETs and some same-origin POSTs, and blocking that would
 *    break the app; the rate limit + entry cap still bound these. (A script or
 *    curl CAN forge an empty Origin, so this is a cost/abuse deterrent, not an
 *    auth boundary — real secrecy stays in the server-only key.)
 *  - Any PRESENT Origin/Referer that is NOT same-origin and NOT allowlisted is
 *    rejected → the route returns 403 + in-theme payload.
 *
 * shortcut: Origin/Referer are client-supplied and forgeable; this stops the
 * browser-embedded cross-site abuse case and casual scripts, not a determined
 * attacker. Upgrade to a signed token if a hard access boundary is ever needed.
 */

/** Parse the scheme+host origin ("https://host[:port]") from a URL-ish string. */
function toOrigin(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const u = new URL(value);
    return u.origin.toLowerCase();
  } catch {
    return undefined;
  }
}

/** Build "https://host" from the request Host header (Vercel is always https). */
function hostOrigin(host: string | undefined): string | undefined {
  if (!host) return undefined;
  const h = host.trim().toLowerCase();
  if (h.length === 0) return undefined;
  return `https://${h}`;
}

/** Split ALLOWED_ORIGINS (comma-separated) into normalised origins. */
export function parseAllowedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => toOrigin(s.trim()) ?? s.trim().toLowerCase())
    .filter((s) => s.length > 0);
}

export interface OriginCheckInput {
  origin?: string;
  referer?: string;
  host?: string;
  /** From env ALLOWED_ORIGINS, already split. */
  allowed: readonly string[];
}

/**
 * Decide whether the request may be served. Returns true to allow.
 * `origin`/`referer`/`host` are the raw header values (case-insensitive).
 */
export function isOriginAllowed(input: OriginCheckInput): boolean {
  const reqOrigin = toOrigin(input.origin) ?? toOrigin(input.referer);

  // No Origin and no Referer: allow (same-origin fetches often omit these).
  if (reqOrigin === undefined) return true;

  const self = hostOrigin(input.host);
  if (self !== undefined && reqOrigin === self) return true;

  return input.allowed.includes(reqOrigin);
}

/** Convenience: read headers + env and decide in one call. */
export function checkRequestOrigin(
  headers: Record<string, string | string[] | undefined>,
  allowedOriginsEnv: string | undefined,
): boolean {
  const pick = (name: string): string | undefined => {
    const v = headers[name];
    return Array.isArray(v) ? v[0] : v;
  };
  return isOriginAllowed({
    origin: pick('origin'),
    referer: pick('referer'),
    host: pick('host'),
    allowed: parseAllowedOrigins(allowedOriginsEnv),
  });
}
