import type { Page, SiteSettings } from "@/lib/types";

/**
 * Texting words (TTR-2572, TTR-5061): the text-message box on the contact and consultation forms, and what the
 * Privacy Policy and Terms say about texts. Carriers and Twilio read them before a business may text.
 *
 * Sanity still holds the old wording (one box for calls and texts together, "by submitting any form ... you consent
 * to receive SMS"), so it is replaced here, after the Sanity read, like lib/title-override.ts does. A page that already
 * has a "Text messages" paragraph gets no second one, and a box that no longer mentions texts is kept: then Sanity wins.
 */

/** "Effective Date" of the Terms. Set it to the day the words go live. */
export const TERMS_UPDATED = "December 23, 2026";

export const PRIVACY_PATH = "/privacy-policy/";
export const TERMS_PATH = "/terms-of-service/";

/** The text-message box. Always optional and unticked; the form shows the last sentence with links. */
export const SMS_CONSENT =
  "By checking this box, I agree to receive text messages about my consultations and requests from Capital Investment LLC at the mobile number I entered. Consent is not a condition of any purchase. Message frequency varies. Message and data rates may apply. Reply STOP to cancel or HELP for help. We do not share mobile numbers with third parties for marketing.";
const SMS_CONSENT_LINKS = "See our Privacy Policy and Terms.";

/** The other box: phone calls only. The old wording without its texting parts. */
export const CALL_CONSENT =
  "By clicking 'Submit,' I provide my express written consent for Capital Investment LLC to contact me via phone calls at the number provided. I agree that these communications may be initiated using automated dialing systems, pre-recorded messages, or AI voice technology for marketing and informational purposes. I understand that consent is not a condition of purchase. I can opt-out at any time by emailing reza@capitalinvestmentllc.com.";

export const PRIVACY_WORDS = [
  "By submitting any form on our website, you consent to receive email messages from **Capital Investment LLC** regarding your inquiries, scheduled consultations, and related updates.",
  "**Text messages (SMS).** If you give us your mobile number and agree to receive texts, Capital Investment LLC will only text you the messages you asked for, such as consultation updates and replies to your requests. Message frequency varies. Message and data rates may apply. Reply STOP at any time to stop texts, or HELP for help. We never sell or share your mobile number or your text message consent with third parties or affiliates for marketing or promotional purposes.",
  "You can also opt out at any time by contacting us through our website.",
];

export const TERMS_WORDS =
  "**Text messages.** When you opt in, Capital Investment LLC may text you about your consultations and requests. Message frequency varies. Message and data rates may apply. Reply STOP to cancel at any time; you will get one text confirming it. Reply HELP for help, or call 305-404-6426. Consent to texts is not a condition of any purchase. Carriers are not liable for delayed or undelivered messages.";

/** What the lead says about texting: "yes" only for the ticked box of a form that shows it, with the words agreed to. */
export function smsConsentFields(form: string, ticked: unknown): { sms_consent: "yes" | "no"; sms_consent_text: string } {
  const yes = hasSmsBox(form) && ticked === true;
  return { sms_consent: yes ? "yes" : "no", sms_consent_text: yes ? `${SMS_CONSENT} ${SMS_CONSENT_LINKS}` : "" };
}

/** The careers form has no text-message box: applicants are not texted. */
export const hasSmsBox = (form: string) => form === "contact" || form === "consultation";

export function withCallConsent(s: SiteSettings): SiteSettings {
  return MENTIONS_TEXTS.test(s.consentText) ? { ...s, consentText: CALL_CONSENT } : s;
}

const MENTIONS_TEXTS = /\bSMS\b|\btext(s|ed|ing)?\b/i;
/** The old claims, as sentences: that submitting any form agrees to texts, and how to stop those texts. */
const OLD_PRIVACY = [
  /[^.\n]*\bsubmitting any form\b[^.\n]*\byou (?:consent|agree) to\b[^.\n]*(?:\bSMS\b|\btext(?:s|ing)?\b)[^.\n]*\.[^\S\n]*/gi,
  /Message and data rates may apply\. You can opt out at any time by replying[^.\n]*\.[^\S\n]*/gi,
];
const isText = (p: unknown): p is string => typeof p === "string";
const hasWords = (body: string[]) => body.some((p) => isText(p) && /^[#*\s]*text messages\b/im.test(p));

/** The paragraphs without the old claims. A paragraph that held nothing else goes. */
function withoutOldClaims(body: string[]): string[] {
  return body.flatMap((p) => {
    if (!isText(p)) return [p];
    const left = OLD_PRIVACY.reduce((t, re) => t.replace(re, ""), p);
    return left === p ? [p] : left.trim() ? [left.trim()] : [];
  });
}

/**
 * The Privacy Policy and Terms with their texting words: after the privacy page's "Communications & SMS Consent" line,
 * and before the terms' "Changes to Terms" (or at the end when that place is gone). Every other page comes back as it was.
 */
export function withTextingWords(pages: Page[]): Page[] {
  return pages.map((page) => {
    const privacy = page.path === PRIVACY_PATH;
    if (!privacy && page.path !== TERMS_PATH) return page;
    const legal = page.sections.flatMap((s) => (s._type === "legal" ? [privacy ? withoutOldClaims(s.body ?? []) : s.body ?? []] : []));
    const done = legal.some(hasWords);
    const place = (body: string[]) => body.findIndex((p) => isText(p) && (privacy ? /Communications & SMS Consent/.test(p) : /^##.*Changes to Terms/.test(p)));
    const target = Math.max(0, legal.findIndex((b) => place(b) >= 0));
    let n = -1;
    return {
      ...page,
      sections: page.sections.map((s) => {
        if (s._type !== "legal") return s;
        n++;
        let body = s.body ?? [];
        if (privacy) body = withoutOldClaims(body);
        else if (!done) body = body.map((p) => (isText(p) && p.startsWith("**Effective Date:**") ? `**Effective Date:** ${TERMS_UPDATED}` : p));
        if (!done && n === target) {
          const at = place(body);
          const cut = at < 0 ? body.length : privacy ? at + 1 : at;
          body = [...body.slice(0, cut), ...(privacy ? PRIVACY_WORDS : [TERMS_WORDS]), ...body.slice(cut)];
        }
        return { ...s, body };
      }),
    };
  });
}
