import Script from "next/script";
import { CONTACT_TAP_SCRIPT } from "@/lib/conversions";
import { googleLoader } from "@/lib/google-loader";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
const AHREFS_KEY = process.env.NEXT_PUBLIC_AHREFS_KEY;

/**
 * Google Analytics 4, Tag Manager and Ahrefs Web Analytics (the old site ran
 * all three). Loaded after the page is idle; nothing loads when the env vars
 * are empty (Vercel environment variables, set Dec 8 with the old site's IDs; TTR-3844).
 *
 * Page views and events: the Tag Manager container also has a Google tag for the same GA4 ID. The site's Google tag
 * loads first and Tag Manager after it (lib/google-loader.ts), so the two share the site's instance: one page_view per
 * page and per in-app page change, and the site's own events go out (TTR-3844).
 * The container's own phone_click tag (Tag Manager link click) is separate from phone_call_click below.
 */
export function Analytics() {
  return (
    <>
      {GA_ID || GTM_ID ? <Script id="google" strategy="lazyOnload">{googleLoader(GA_ID, GTM_ID)}</Script> : null}
      {GA_ID || GTM_ID ? <Script id="contact-taps" strategy="afterInteractive">{CONTACT_TAP_SCRIPT}</Script> : null}
      {AHREFS_KEY ? <Script src="https://analytics.ahrefs.com/analytics.js" data-key={AHREFS_KEY} strategy="lazyOnload" /> : null}
    </>
  );
}
