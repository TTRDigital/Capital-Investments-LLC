/*
 * Typing slips that Sanity may still hold (the pages were loaded with them). lib/data has the right words, but Sanity's
 * words win (lib/merge.ts), so they are mended here as they are read (fromCms in lib/cms.ts). Nothing is written to
 * Sanity, and text that no longer has the slip is left alone.
 *
 * Remove this file, its test and its call in lib/cms.ts once the same corrections are made in /cms.
 */
const SLIPS: [old: string, now: string][] = [
  // /locations/miami-florida/commercial-real-estate-services-in-park-west-miami/
  ["**[**Explore Our Property Management Service**](/services/property-management/)**", "**[Explore Our Property Management Service](/services/property-management/)**"],
  // /locations/miami-florida/commercial-real-estate-services-in-downtown-miami/
  ["_Miami 21 zoning code_is essential", "_Miami 21 zoning code_ is essential"],
  ["According to[Benoit Properties]", "According to [Benoit Properties]"],
  // /locations/brickell-miami/
  ["full range of[commercial real estate services]", "full range of [commercial real estate services]"],
  ["and other[areas we serve]", "and other [areas we serve]"],
  ["mixed-use spaces or mixed-use for both", "mixed-use spaces for both"],
  // /locations/virginia/ (the next sentence says "a hub of growth and innovation" again)
  ["market is hub of growth and innovation, experiencing dynamic shifts", "market is experiencing dynamic shifts"],
  // /services/development-services-and-project-management/
  ["sustainable developments. wWe stand out", "sustainable developments. We stand out"],
  // /services/landlord-and-tenant-representation/
  ["Contact Capital Investment LLC us today", "Contact Capital Investment LLC today"],
  // /team/
  ["for $7 million Sublease of restaurant space for Caffe Nero 2,736 SF to Yum Corp.", "for $7 million, and the sublease of restaurant space for Caffe Nero, 2,736 SF, to Yum Corp."],
  ["part of the The District Wharf", "part of The District Wharf"],
  ["Contractor’s license .", "Contractor’s license."],
];

/** "- **Cap Rates:**Generally low": a list line whose bold label runs into the text (Coral Gables, Downtown Miami, South Beach). */
const LABEL = /^(- \*\*[^*]+[:-]\*\*)(?=[A-Za-z])/;

export function mendSlips(s: string): string {
  return SLIPS.reduce((t, [old, now]) => t.replaceAll(old, () => now), s).replace(LABEL, "$1 ");
}
