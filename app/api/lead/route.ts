import { MIN_FILL_MS, RESUME_SERVER_PROBLEM, attributionKeys, resumeProblem, resumeTooBigToSend } from "@/lib/lead-options";
import { after } from "next/server";
import { clientIp, guardLead, rateLimited, SPAM_LABEL } from "@/lib/spam-guard";
import { cleanPhone, hasAreaCode } from "@/lib/phone";
import { pathOf, refusedPayload, sendRefused } from "@/lib/refused-report";
import { deliverLead, deliverLeadWithFile, resumeNotSent, SITE_ORIGIN } from "@/lib/lead-deliver";

/*
 * Lead forms (contact, consultation, careers; the first two take an optional
 * comment). Checks the same rules
 * as the form, filters spam, then sends the lead to TTR OS, which saves it for
 * Capital Investment LLC in its CRM (lib/lead-deliver.ts; no GoHighLevel, no webhook). Settings (Vercel):
 *   TTR_SITE_KEY   optional, the public site key from TTR OS (Capital > Integrations); else
 *                  NEXT_PUBLIC_TTR_SITE_KEY, else Capital's key, which also ships in every page
 *   TTR_OS_URL     optional, default https://portal.ttrdigitalmarketing.com
 * A careers resume is sent to TTR OS with the lead when it is up to 4 MB; a 4 to 5 MB file is kept back and the lead says so.
 */
export const runtime = "nodejs";

const FORMS: Record<string, Record<string, boolean>> = {
  contact: { full_name: true, email: true, phone: true, comment: false },
  consultation: { full_name: true, email: true, phone: true, comment: false },
  careers: { full_name: true, email: true, phone: false },
};

/** TTR OS tracker key (public, the same one components/layout/SiteShell.tsx uses), for the refusal counts. */
const TRACKER_KEY = process.env.NEXT_PUBLIC_TTR_SITE_KEY || "rpHDHW5PBWuKNAXadcNPiQ";

/** One reason-only refusal event to TTR OS, sent after the reply is out (lib/refused-report.ts); never changes the answer. */
function reportRefused(host: string, path: string, reason: string) {
  const payload = refusedPayload(TRACKER_KEY, host, path, reason);
  after(() => sendRefused(payload));
}

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "").toLowerCase();
  if (origin) {
    let oh = "";
    try { oh = new URL(origin).hostname.toLowerCase(); } catch { /* bad origin */ }
    if (oh !== host) return reply(403, { ok: false, error: "Forbidden." });
  }
  if (rateLimited(clientIp(req))) {
    reportRefused(host, "/api/lead/", "rate-limit");
    return reply(429, { ok: false, error: "Too many requests. Please call us instead." });
  }

  let input: Record<string, unknown> | null = null;
  let hasResume = false;
  let resumeName = "";
  let resumeFile: File | null = null;
  try {
    if ((req.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) {
      const fd = await req.formData();
      input = JSON.parse(String(fd.get("payload") ?? ""));
      const f = fd.get("resume");
      const skipped = fd.get("resume_skipped");
      if (f && typeof f === "object" && "name" in f) {
        hasResume = true;
        resumeFile = f as File;
        resumeName = String(resumeFile.name).replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 120);
        if (resumeProblem(resumeName, resumeFile.size)) return reply(422, { ok: false, error: "Please check the form.", fields: { resume: RESUME_SERVER_PROBLEM } });
        if (resumeTooBigToSend(resumeFile.size)) resumeFile = null; // 4 to 5 MB: the lead goes without it
      } else if (typeof skipped === "string" && skipped) {
        // The form kept a 4 to 5 MB file back (too big to send through Vercel): the lead goes without it.
        hasResume = true;
        resumeName = skipped.replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 120);
      }
    } else {
      input = JSON.parse((await req.text()).slice(0, 64 * 1024));
    }
  } catch {
    return reply(400, { ok: false, error: "Invalid request." });
  }
  if (!input || typeof input !== "object") return reply(400, { ok: false, error: "Invalid request." });

  const form = text(input.form, 20);
  const rules = FORMS[form];
  if (!rules) return reply(400, { ok: false, error: "Invalid request." });

  const lead: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const [field, required] of Object.entries(rules)) {
    const typed = text(input[field], field === "email" ? 200 : field === "comment" ? 2000 : 120);
    const v = field === "phone" ? cleanPhone(typed) : typed;
    lead[field] = v;
    if (!v) {
      if (required) errors[field] = "This field is required.";
      continue;
    }
    if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[field] = "Please enter a valid email address.";
    if (field === "phone" && !hasAreaCode(v)) errors[field] = "Please enter a phone number with area code.";
    if (["full_name", "first_name", "last_name"].includes(field) && v.length < 2) errors[field] = "Please enter your name.";
  }
  if (input.consent !== true) errors.consent = "Please check the box to agree.";
  if (form === "careers" && !hasResume) errors.resume = "Please attach your resume.";
  if (Object.keys(errors).length) return reply(422, { ok: false, error: "Please check the form.", fields: errors });

  // Spam (lib/spam-guard.ts): a doubtful lead is still sent, marked "Possible spam". For a "drop" nothing is sent, and the answer is an
  // error, never ok: it could be a person (autofill and a quick press), who is then asked to try again or call. A second press goes through.
  const verdict = await guardLead({
    trap: input.website_url,
    elapsedMs: input.elapsed_ms,
    minFillMs: MIN_FILL_MS,
    texts: [lead.full_name ?? "", lead.first_name ?? "", lead.last_name ?? "", text(input.position, 200), lead.email ?? ""],
    recaptchaToken: input.recaptcha_token,
    ip: clientIp(req),
  });
  if (verdict.action === "drop") {
    reportRefused(host, pathOf(input.page_url, "/api/lead/"), verdict.reason);
    return reply(400, { ok: false, error: "Not sent. Please try again, or call us instead." });
  }
  const spam = verdict.note;

  const fullName = lead.full_name ?? `${lead.first_name} ${lead.last_name}`.trim();
  const fields: Record<string, string> = {
    name: fullName,
    first_name: lead.first_name ?? "",
    last_name: lead.last_name ?? "",
    email: lead.email ?? "",
    phone: lead.phone ?? "",
    message: lead.comment ?? "",
    position: text(input.position, 200),
    consent: "yes",
    consent_text: text(input.consent_text, 1000),
    spam_check: spam,
    page_url: text(input.page_url, 1000),
    test: input.test === 1 || input.test === "1" || input.test === true ? "1" : "",
  };
  for (const k of attributionKeys) fields[k] = text(input[k], 200);
  if (verdict.unverified) {
    // It could be a program that typed in somebody else's number, so it signs nobody up for calls or texts.
    for (const k of Object.keys(fields)) if (k.includes("consent")) fields[k] = "";
    fields.sms_consent = "no";
    fields.spam_check = `${spam}. The robot check could not run, so no yes to calls or texts was recorded`;
  }
  if (hasResume && !resumeFile) fields.resume_file = resumeNotSent(resumeName);

  const leadOut = {
    form: verdict.possibleSpam ? `${SPAM_LABEL}: ${form}` : form,
    fields,
    pageUrl: text(input.page_url, 1000) || `${SITE_ORIGIN}/`,
    referrer: text(input.referrer, 1000),
    landingPage: text(input.landing_page, 1000),
    userAgent: req.headers.get("user-agent") ?? "",
    ip: clientIp(req),
  };
  // A careers resume goes with the lead (TTR OS /api/site/form/file), so the alert says it is attached.
  const delivered = resumeFile
    ? await deliverLeadWithFile(leadOut, { name: resumeName, type: resumeFile.type, bytes: resumeFile })
    : await deliverLead(leadOut);
  if (!delivered) return reply(502, { ok: false, error: "Please call us instead." });
  return reply(200, { ok: true, delivered: true });
}
