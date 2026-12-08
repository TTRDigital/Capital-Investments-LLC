/**
 * Loads the Google tag (GA4) first and Tag Manager only once it is in (TTR-3844).
 * The Tag Manager container also has a Google tag for the same GA4 ID. When Tag Manager's copy loads first, it owns the tag,
 * and the site's own gtag('event') calls (phone_call_click, email_click, generate_lead) are never sent (seen live on the
 * team pages, Dec 8). With the site's copy first, Tag Manager reuses it: one page_view per page, and every event goes out.
 * If the Google tag fails to load, Tag Manager still loads after a short wait. Nothing loads for an empty ID.
 */
export const GTM_FALLBACK_MS = 4000;

const ID = /^(G|GTM)-[A-Z0-9]+$/;

export function googleLoader(gaId?: string | null, gtmId?: string | null): string {
  const ga = gaId && ID.test(gaId) ? gaId : "";
  const gtm = gtmId && ID.test(gtmId) ? gtmId : "";
  if (!ga && !gtm) return "";
  const loadGtm = gtm
    ? `function gtm(){if(w.__ttrGtm)return;w.__ttrGtm=1;w.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});var j=d.createElement('script');j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id=${gtm}';d.head.appendChild(j)}`
    : `function gtm(){}`;
  const loadGa = ga
    ? `function gtag(){w.dataLayer.push(arguments)}w.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');` +
      `var g=d.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=${ga}';g.onload=gtm;g.onerror=gtm;d.head.appendChild(g);setTimeout(gtm,${GTM_FALLBACK_MS});`
    : `gtm();`;
  return `(function(w,d){w.dataLayer=w.dataLayer||[];${loadGtm}${loadGa}})(window,document);`;
}
