/*
 * Spam refusal counts for TTR OS (TTR-2496): each refused lead is reported as one reason-only event, so the
 * portal can show a daily count per reason. Never the form's contents, a name, an email or the IP address:
 * the payload is exactly { k, site, path, reason }. Sent from the server after the reply (lib route uses
 * next/server `after`), with a short timeout; any failure is ignored, so the form's answer never changes.
 *
 * No imports, so `node --experimental-strip-types` runs the tests.
 */

export const REFUSED_URL = "https://portal.ttrdigitalmarketing.com/api/site/refused";
const TIMEOUT_MS = 1500;

export type RefusedReason = "too_fast" | "no_timing" | "honeypot" | "recaptcha" | "rate_limit" | "blocked_word" | "link_spam" | "bad_email" | "other";
export type RefusedPayload = { k: string; site: string; path: string; reason: RefusedReason };

/** lib/spam-guard.ts's reasons onto the portal's list. */
export function refusedReason(guardReason: string): RefusedReason {
  if (guardReason === "hidden-field") return "honeypot";
  if (guardReason === "no-timing") return "no_timing";
  if (guardReason === "too-fast") return "too_fast";
  if (guardReason === "rate-limit") return "rate_limit";
  if (guardReason.startsWith("recaptcha")) return "recaptcha";
  return "other";
}

/** A page path with no query or fragment, from the page_url the form sent, else the fallback (the route's own path). */
export function pathOf(pageUrl: unknown, fallback: string): string {
  if (typeof pageUrl === "string" && pageUrl) {
    try {
      const p = new URL(pageUrl).pathname;
      if (/^\/[A-Za-z0-9\-._~/%]*$/.test(p) && p.length <= 300) return p;
    } catch {
      /* not a URL */
    }
  }
  return fallback;
}

/** The event: these four keys and nothing else. */
export function refusedPayload(key: string, site: string, path: string, guardReason: string): RefusedPayload {
  return { k: key, site: site.slice(0, 200), path: path.slice(0, 300), reason: refusedReason(guardReason) };
}

/** Sends one event. Resolves whatever happens (time out, network error, any answer). */
export async function sendRefused(p: RefusedPayload, fetchFn: typeof fetch = fetch): Promise<void> {
  try {
    await fetchFn(REFUSED_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(p), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    /* counts are best effort */
  }
}
