import { MIN_FILL_MS, attributionKeys } from "@/lib/lead-options";
import { after } from "next/server";
import { clientIp, guardLead, rateLimited, SPAM_LABEL } from "@/lib/spam-guard";
import { pathOf, refusedPayload, sendRefused } from "@/lib/refused-report";
import { deliverLead, SITE_ORIGIN } from "@/lib/lead-deliver";

/*
 * Lead forms (contact, consultation, careers; the first two take an optional
 * comment). Checks the same rules
 * as the form, filters spam, then sends the lead to TTR OS, which saves it for
 * Capital Investment LLC in its CRM (lib/lead-deliver.ts; no GoHighLevel, no webhook). Settings (Vercel):
 *   TTR_SITE_KEY   optional, the public site key from TTR OS (Capital > Integrations); else
 *                  NEXT_PUBLIC_TTR_SITE_KEY, else Capital's key, which also ships in every page
 *   TTR_OS_URL     optional, default https://portal.ttrdigitalmarketing.com
 * A careers resume cannot be emailed from here: the lead is saved with the
 * file name, and the person is asked to email the resume.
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
  try {
    if ((req.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) {
      const fd = await req.formData();
      input = JSON.parse(String(fd.get("payload") ?? ""));
      const f = fd.get("resume");
      if (f && typeof f === "object" && "name" in f) {
        hasResume = true;
        resumeName = String((f as File).name).replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 120);
        const size = (f as File).size;
        const ext = resumeName.split(".").pop()?.toLowerCase() ?? "";
        if (size > 5 * 1024 * 1024 || !["pdf", "doc", "docx"].includes(ext)) {
          return reply(422, { ok: false, error: "Please check the form.", fields: { resume: "Please attach a PDF or Word document under 5 MB." } });
        }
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
    const v = text(input[field], field === "email" ? 200 : field === "comment" ? 2000 : 120);
    lead[field] = v;
    if (!v) {
      if (required) errors[field] = "This field is required.";
      continue;
    }
    if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[field] = "Please enter a valid email address.";
    if (field === "phone" && (!/^[0-9()#&+*\-=. ]+$/.test(v) || v.replace(/\D/g, "").length < 10)) errors[field] = "Please enter a phone number with area code.";
    if (["full_name", "first_name", "last_name"].includes(field) && v.length < 2) errors[field] = "Please enter your name.";
  }
  if (input.consent !== true) errors.consent = "Please check the box to agree.";
  if (form === "careers" && !hasResume) errors.resume = "Please attach your resume.";
  if (Object.keys(errors).length) return reply(422, { ok: false, error: "Please check the form.", fields: errors });

  // Spam (lib/spam-guard.ts): a bot gets the usual ok answer and nothing is sent; a doubtful lead is still sent, marked "Possible spam".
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
    return reply(200, { ok: true });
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
    ...(hasResume ? { resume_file: `${resumeName} (not delivered: ask the person to email it)` } : {}),
    consent: "yes",
    consent_text: text(input.consent_text, 1000),
    spam_check: spam,
    page_url: text(input.page_url, 1000),
    test: input.test === 1 || input.test === "1" || input.test === true ? "1" : "",
  };
  for (const k of attributionKeys) fields[k] = text(input[k], 200);

  const delivered = await deliverLead({
    form: verdict.possibleSpam ? `${SPAM_LABEL}: ${form}` : form,
    fields,
    pageUrl: text(input.page_url, 1000) || `${SITE_ORIGIN}/`,
    referrer: text(input.referrer, 1000),
    landingPage: text(input.landing_page, 1000),
    userAgent: req.headers.get("user-agent") ?? "",
    ip: clientIp(req),
  });
  if (!delivered) return reply(502, { ok: false, error: "Please call us instead." });
  return reply(200, { ok: true, delivered: true });
}
