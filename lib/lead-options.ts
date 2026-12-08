/* Constants for the lead forms. app/api/lead/route.ts repeats the field rules: keep them in sync. */

export const attributionKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;

export const ATTRIBUTION_STORAGE_KEY = "ci_attribution";

/** Minimum time a human needs to fill a form. Faster submits are treated as suspect. */
export const MIN_FILL_MS = 2500;

/**
 * Resume upload limits (careers form). The file goes to TTR OS with the lead (lib/lead-deliver.ts). Vercel takes at most
 * about 4.5 MB per request, form fields included, so the file itself is kept under 4 MB.
 */
export const RESUME_MAX_BYTES = 4 * 1024 * 1024;
export const RESUME_TYPES = ["pdf", "doc", "docx", "rtf", "txt", "jpg", "jpeg", "png"] as const;
export const RESUME_ACCEPT = RESUME_TYPES.map((t) => `.${t}`).join(",");

/** What is wrong with a resume file, in the form's own words, or undefined when it is fine. Used by the form and the server. */
export function resumeProblem(name: string, size: number): string | undefined {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!(RESUME_TYPES as readonly string[]).includes(ext)) return "Please attach a PDF, Word, RTF, TXT, JPG or PNG file.";
  if (size > RESUME_MAX_BYTES) return "Please attach a file under 4 MB.";
  return undefined;
}

export type FormKind = "contact" | "consultation" | "careers";
