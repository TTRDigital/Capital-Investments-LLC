/*
 * Website leads into TTR OS's own CRM (TTR-3952, Kia Dec 8: Capital's leads go to TTR OS, not GoHighLevel).
 * Server-side only: app/api/lead/route.ts validates the form and filters spam, then calls deliverLead().
 *
 * POST <TTR OS>/api/site/form, urlencoded, the same endpoint and fields the TTR OS tracker uses:
 *   k  the site key (TTR_SITE_KEY or NEXT_PUBLIC_TTR_SITE_KEY; Capital's public key by default)
 *   p  the page path, r the referrer, u the landing URL (with its UTM / gclid query)
 *   f_name, f_email, f_phone, f_message and every other form field as f_<name>
 *   f_test=1 for a test lead (a name starting "TTR TEST"): TTR OS tags it test and sends no alert
 * Headers: the visitor's own User-Agent (TTR OS drops bot user agents), their IP, Origin = the site's domain.
 * A careers lead with a resume goes to <TTR OS>/api/site/form/file instead (multipart: the same k, p, r, u and f_ fields,
 * the file under f_resume_file), so the alert says the resume is attached. If that fails, the lead still goes the plain way.
 * Nothing else receives the lead: there is no webhook of any kind in this code or its settings.
 *
 * Signed send (lib/ttr-os-signed.ts, TTR-4129): with TTR_FORM_SECRET set, the lead is signed and counts as delivered only
 * when TTR OS answers that it kept it. Without it the send is unsigned as before, and TTR OS's 204 can't tell a saved lead
 * from a refused one, so the site needs its form secret before a refusal can show the visitor "please call us".
 *
 * No imports from the app, so `node --test` runs it (lib/lead-deliver.test.ts).
 */
import { answerOf, prepareSend } from "./ttr-os-signed.ts";

export const SITE_ORIGIN = "https://www.capitalinvestmentllc.com";
const DEFAULT_SITE_KEY = "rpHDHW5PBWuKNAXadcNPiQ"; // public: it ships in every page (components/layout/SiteShell.tsx)
const DEFAULT_TTR_OS = "https://portal.ttrdigitalmarketing.com";

export type Lead = {
  form: string;
  fields: Record<string, string>;
  pageUrl: string;
  referrer: string;
  landingPage: string;
  userAgent: string;
  ip: string;
};

const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();

export function siteKey(env: Record<string, string | undefined> = process.env): string {
  return clean(env.TTR_SITE_KEY) || clean(env.NEXT_PUBLIC_TTR_SITE_KEY) || DEFAULT_SITE_KEY;
}

/** A lead from the team's own test: the name starts with "TTR TEST" (any case), or the form sent test=1. */
export function isTestLead(fields: Record<string, string>): boolean {
  return /^\s*ttr test/i.test(fields.name ?? "") || fields.test === "1";
}

const pathOf = (url: string) => {
  try {
    return new URL(url).pathname;
  } catch {
    return "/";
  }
};

/** The urlencoded body TTR OS reads. Empty fields are left out. */
export function ttrOsBody(lead: Lead, key: string): URLSearchParams {
  const body = new URLSearchParams();
  body.set("k", key);
  body.set("p", pathOf(lead.pageUrl));
  body.set("r", lead.referrer);
  body.set("u", lead.landingPage);
  body.set("f_form", lead.form);
  for (const [name, value] of Object.entries(lead.fields)) if (value && name !== "test") body.set(`f_${name}`, value);
  if (isTestLead(lead.fields)) body.set("f_test", "1");
  return body;
}

/** The f_resume_file text when the file did not reach TTR OS (the file post failed, or the file was too big to send). */
export const resumeNotSent = (name: string) => `${name} (the file did not reach TTR OS: ask the person to email it)`;

export type Attachment = { name: string; type: string; bytes: Blob };

/** The multipart body for /api/site/form/file: every field of ttrOsBody, plus the file under f_resume_file. */
export function ttrOsFileBody(lead: Lead, key: string, file: Attachment): FormData {
  const fd = new FormData();
  for (const [k, v] of ttrOsBody({ ...lead, fields: { ...lead.fields, resume_file: "" } }, key)) fd.append(k, v);
  fd.append("f_resume_file", new File([file.bytes], file.name, { type: file.type || "application/octet-stream" }));
  return fd;
}

const headersFor = (lead: Lead, extra: Record<string, string> = {}) => ({
  ...extra,
  "user-agent": lead.userAgent || "Mozilla/5.0 (capitalinvestmentllc.com form)",
  ...(lead.ip ? { "x-forwarded-for": lead.ip } : {}),
  origin: SITE_ORIGIN,
});

/**
 * A careers lead with its resume: the file post first, alone. TTR OS answers a JSON note, which is logged.
 * If the file post fails, the lead is sent the plain way (deliverLead) with a note that the file did not arrive, so it is never lost.
 */
export async function deliverLeadWithFile(lead: Lead, file: Attachment, env: Record<string, string | undefined> = process.env, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const os = (clean(env.TTR_OS_URL) || DEFAULT_TTR_OS).replace(/\/$/, "");
  let why = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(`${os}/api/site/form/file`, { method: "POST", headers: headersFor(lead), body: ttrOsFileBody(lead, siteKey(env), file), signal: AbortSignal.timeout(8000), cache: "no-store" });
      // The file post answers JSON; only 200 with ok=true means the lead and its file were kept. Its empty 204 means TTR OS
      // ignored the post, so the lead goes the plain way below.
      const json = (await res.json().catch(() => null)) as { ok?: unknown; note?: unknown } | null;
      if (res.status === 200 && json?.ok === true) {
        console.log("[lead] resume sent to TTR OS:", String(json.note ?? "").slice(0, 500));
        return true;
      }
      why = `TTR OS answered ${res.status}`;
      if (res.status !== 429 && res.status < 500) break;
    } catch (err) {
      why = String(err).slice(0, 200);
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 600));
  }
  console.error("[lead] resume file post failed, sending the lead without the file:", why);
  return deliverLead({ ...lead, fields: { ...lead.fields, resume_file: resumeNotSent(file.name) } }, env, fetchFn);
}

/**
 * Sends the lead to TTR OS (one retry on a 5xx, 429 or network error). True when TTR OS took it: signed, only when it
 * answered ok=true; unsigned (no form secret yet), on any 2xx. On failure the lead's contact details are logged, so nobody
 * is lost: they can be entered by hand.
 */
export async function deliverLead(lead: Lead, env: Record<string, string | undefined> = process.env, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const os = (clean(env.TTR_OS_URL) || DEFAULT_TTR_OS).replace(/\/$/, "");
  const send = prepareSend(ttrOsBody(lead, siteKey(env)), headersFor(lead, { "content-type": "application/x-www-form-urlencoded" }), lead.ip, env);
  let why = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(`${os}/api/site/form`, { method: "POST", headers: send.headers, body: send.body, signal: AbortSignal.timeout(8000), cache: "no-store" });
      const answer = await answerOf(res, send.signed);
      if (answer.delivered) return true;
      why = answer.log ?? "";
      if (!answer.retry) break;
    } catch (err) {
      why = String(err).slice(0, 200);
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 600));
  }
  const f = lead.fields;
  console.error(
    "[lead] NOT delivered to TTR OS, enter it by hand:",
    JSON.stringify({ form: lead.form, name: f.name, email: f.email, phone: f.phone, message: f.message, page: lead.pageUrl }),
    why,
  );
  return false;
}
