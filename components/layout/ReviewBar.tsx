import { draftMode } from "next/headers";

/** TTR OS's editing bar ("Edit this page" and notes) for clients on their review links (TTR-3355). */
const BAR = "https://ttr-portal.vercel.app/api/site/notes/bar";

/**
 * Loads the bar only on review pages: when draft mode is on (the signed /api/preview link turns it on, so TTR OS
 * review links on the production domain get it) or on a Vercel preview deployment. Normal visitors get nothing.
 * The bar does nothing without a review token.
 */
export async function ReviewBar() {
  let on = process.env.VERCEL_ENV === "preview";
  if (!on) {
    try {
      on = (await draftMode()).isEnabled;
    } catch {
      on = false;
    }
  }
  return on ? <script defer src={BAR} /> : null;
}
