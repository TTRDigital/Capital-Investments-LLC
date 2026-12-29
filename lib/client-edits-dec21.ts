/*
 * The client's edits of December 21, 2026 (TTR-5114), for as long as Sanity still holds the old words.
 *
 * lib/data has the new words, but Sanity's words win (lib/merge.ts), so its documents are corrected here as they are
 * read, before anything else sees them (mergePages in lib/cms.ts). Nothing is written to Sanity. Each edit looks for
 * the old words on that one page: once they are gone from Sanity, it does nothing.
 *
 * Remove this file, its test and its call in lib/cms.ts once the same edits are made in /cms and the Government
 * Center page is deleted there. The redirects in lib/url-map.ts stay.
 */

type Doc = Record<string, unknown>;
const isObj = (v: unknown): v is Doc => typeof v === "object" && v !== null && !Array.isArray(v);

/** The deleted page. lib/url-map.ts sends its address to the Miami page. */
export const DELETED_PATH = "/locations/miami-florida/commercial-real-estate-services-in-government-center-miami/";

const EDITS: Record<string, [old: RegExp, now: string][]> = {
  "/": [
    [/your trusted partner in financial growth and wealth management/g, "your trusted partner in business and financial growth"],
    [/founded by Attorney Reza Sabaii in 2014/g, "founded by attorney Reza Sabaii in 2014"],
    [/^Two Convenient Locations$/, "MAIN OFFICE Locations"],
  ],
  // "Who leads the firm?": the client took out what stood between "Principal Broker." and "Agents who join ...". The request
  // cuts off the end of the old words, so they are matched up to the sentence that stays. Without that sentence: no change.
  "/careers/": [[/The firm is attorney-owned with in-house legal review, and it focuses on[\s\S]*?\s+(?=Agents who join work within that approach\.)/g, ""]],
};

function walk(v: unknown, edits: [RegExp, string][]): unknown {
  if (typeof v === "string") return edits.reduce((s, [old, now]) => s.replace(old, now), v);
  // A link to the deleted page goes from every list of links (the Miami page's "Areas We Serve").
  if (Array.isArray(v)) return v.filter((x) => !(isObj(x) && x.href === DELETED_PATH)).map((x) => walk(x, edits));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, edits)]));
  return v;
}

/** Sanity's page documents with the edits made, and without the deleted page. */
export function withDec21Edits(docs: Doc[]): Doc[] {
  return docs.filter((d) => d.path !== DELETED_PATH).map((d) => walk(d, EDITS[String(d.path)] ?? []) as Doc);
}
