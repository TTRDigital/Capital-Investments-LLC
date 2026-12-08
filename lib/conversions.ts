/**
 * Conversion events Capital sends to Google Analytics 4 (TTR-3844, same pattern as Smiles by Jiveh, TTR-3457).
 * - phone_call_click: the first tap on any tel: link in a page view (a second tap on the same page is the same call).
 * - email_click: the first tap on any mailto: link in a page view.
 * - generate_lead: once per form the server really delivered to TTR OS (never on a blocked, failed or spam send).
 * Each event goes out once: through gtag() when the Google tag is on the page (gtag queues it in dataLayer until
 * Google's script loads), otherwise as a Tag Manager dataLayer event. No number, address, name or other personal data
 * is sent, only the page path.
 */
export const CONTACT_TAP_SCRIPT =
  `(function(){var seen={};document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href^="tel:"],a[href^="mailto:"]');` +
  `if(!a)return;var n=/^tel:/i.test(a.getAttribute('href'))?'phone_call_click':'email_click';if(seen[n])return;seen[n]=true;var p={page_path:location.pathname};` +
  `if(window.gtag)window.gtag('event',n,p);else(window.dataLayer=window.dataLayer||[]).push(Object.assign({event:n},p))},true)})();`;

type Win = { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] };

/** One generate_lead, sent the same way as the taps. Call it only after the server delivered the form. */
export function sendLead(params: Record<string, string> = {}, w: Win = globalThis as unknown as Win) {
  if (w.gtag) w.gtag("event", "generate_lead", params);
  else (w.dataLayer = w.dataLayer || []).push({ event: "generate_lead", ...params });
}

/**
 * True only when /api/lead says it delivered the form to TTR OS ({ ok: true, delivered: true }).
 * The spam trap also answers { ok: true } so a bot learns nothing: that is not a lead.
 */
export function leadDelivered(body: unknown) {
  return !!body && typeof body === "object" && (body as { delivered?: unknown }).delivered === true;
}
