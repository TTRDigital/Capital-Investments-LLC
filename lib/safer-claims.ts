import type { Page } from "./types.ts";

/*
 * More exact wording on five pages, for as long as Sanity still holds the old words.
 *
 * lib/data has the new words, but a page that is in Sanity shows Sanity's words (lib/merge.ts), so each old phrase is
 * replaced as the pages are read (mergePages in lib/cms.ts). Nothing is written to Sanity. A phrase that someone has
 * reworded in /cms is left as it is.
 *
 * Remove this file, its test and its call in lib/cms.ts once the same words are changed in /cms.
 */
export const CLAIMS: [old: string, now: string][] = [
  // /services/ (twice). A broker's opinion of price: Va. Code 54.1-2010, Fla. Stat. 475.612(3), D.C. Code 47-2853.153(g),
  // Md. Bus. Occ. 16-101(b).
  ["Detailed market analysis and property appraisals to provide accurate valuations.", "Detailed market analysis and broker price opinions for buyers and sellers."],
  // /locations/fairfax-county/. The county's short-term lodging rules are for the operator's own permanent residence.
  ["Boutique hotels and short-term rental buildings continue to gain traction.", "Boutique hotels continue to gain traction."],
  // /locations/miami-florida/. Florida taxes the income of corporations.
  ["With no state income tax and other favorable tax incentives", "With no state personal income tax and other favorable tax incentives"],
  // /locations/miami-florida/coral-gables-florida/. The city's Board of Architects, and what it reviews.
  [
    "New development or major renovations may require Architectural Review Board and Planning & Zoning Board approvals",
    "Most exterior work, even painting, signs, windows and awnings, usually needs approval from the City Architect or Board of Architects. Larger projects may also go to the Planning & Zoning Board and the City Commission",
  ],
  // /locations/south-beach-florida/. Fla. Stat. 161.053: the line is set by study and survey.
  [
    "Properties east of Collins must comply with Coastal Construction Control Line (CCCL) regulations, which add permitting layers and structural requirements.",
    "Near the beach, building or digging seaward of the Coastal Construction Control Line (CCCL) needs a state permit unless exempt. The line is set by survey, not by street, so check the state’s online map and confirm with a survey.",
  ],
];

const mend = (v: unknown): unknown => {
  if (typeof v === "string") return CLAIMS.reduce((s, [old, now]) => s.replaceAll(old, () => now), v);
  if (Array.isArray(v)) return v.map(mend);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mend(x)]));
  return v;
};

/** A page with the new wording, wherever it stands in it (its search description and structured data too). */
export const withSaferClaims = (page: Page): Page => mend(page) as Page;
