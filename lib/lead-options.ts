/* Constants for the lead forms. app/api/lead/route.ts repeats the field rules: keep them in sync. */

export const attributionKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;

export const ATTRIBUTION_STORAGE_KEY = "ci_attribution";

/** Minimum time a human needs to fill a form. Faster submits are treated as suspect. */
export const MIN_FILL_MS = 2500;

/**
 * Resume upload limits (careers form). The file goes to TTR OS with the lead (lib/lead-deliver.ts). Vercel takes at most
 * about 4.5 MB per request, form fields included, so only a file up to RESUME_MAX_BYTES is sent. The visible limit stays
 * at 5 MB (RESUME_LIMIT_BYTES) with today's wording: a file between the two is not refused; the lead goes without it, and
 * the alert says to ask the person to email it.
 */
export const RESUME_MAX_BYTES = 4 * 1024 * 1024;
export const RESUME_LIMIT_BYTES = 5 * 1024 * 1024;
export const RESUME_TYPES = ["pdf", "doc", "docx", "rtf", "txt", "jpg", "jpeg", "png"] as const;
export const RESUME_ACCEPT = RESUME_TYPES.map((t) => `.${t}`).join(",");

/** The server's message for a refused resume (unchanged wording). */
export const RESUME_SERVER_PROBLEM = "Please attach a PDF or Word document under 5 MB.";

/** What is wrong with a resume file, in the form's own (unchanged) words, or undefined when it is fine. */
export function resumeProblem(name: string, size: number): string | undefined {
  if (size > RESUME_LIMIT_BYTES) return "Please attach a file under 5 MB.";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!(RESUME_TYPES as readonly string[]).includes(ext)) return "Please attach a PDF or Word document.";
  return undefined;
}

/** A file that passes the form but is too big to send: the lead goes without it. */
export const resumeTooBigToSend = (size: number) => size > RESUME_MAX_BYTES;

export type FormKind = "contact" | "consultation" | "careers";
