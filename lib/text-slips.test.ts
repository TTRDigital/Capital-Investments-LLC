import { test } from "node:test";
import assert from "node:assert/strict";
import { mendSlips } from "./text-slips.ts";
import { mergePages, mergeTeam } from "./cms.ts";
import { fallbackPages } from "./data/pages.ts";
import { fallbackTeam } from "./data/team.ts";

/** Words and signs as Sanity was loaded with them, and what the page must show. */
const LOADED: [path: string, old: string, now: string][] = [
  ["/locations/miami-florida/commercial-real-estate-services-in-park-west-miami/", "**[**Explore Our Property Management Service**](/services/property-management/)**", "**[Explore Our Property Management Service](/services/property-management/)**"],
  ["/locations/miami-florida/commercial-real-estate-services-in-downtown-miami/", "Navigating Downtown Miami’s _Miami 21 zoning code_is essential to maximizing development potential.", "Navigating Downtown Miami’s _Miami 21 zoning code_ is essential to maximizing development potential."],
  ["/locations/virginia/", "Virginia’s commercial real estate market is hub of growth and innovation, experiencing dynamic shifts, offering", "Virginia’s commercial real estate market is experiencing dynamic shifts, offering"],
  ["/locations/brickell-miami/", "high-traffic retail or mixed-use spaces or mixed-use for both short-term", "high-traffic retail or mixed-use spaces for both short-term"],
  ["/services/development-services-and-project-management/", "quality, sustainable developments. wWe stand out", "quality, sustainable developments. We stand out"],
  ["/services/landlord-and-tenant-representation/", "Contact Capital Investment LLC us today for expert", "Contact Capital Investment LLC today for expert"],
  ["/locations/miami-florida/coral-gables-florida/", "- **Miracle Mile -**Ideal for boutique retail", "- **Miracle Mile -** Ideal for boutique retail"],
];

test("with the old words in Sanity, the page shows the mended ones, and the built-in text has them too", () => {
  for (const [path, old, now] of LOADED) {
    const [page] = mergePages([{ path, sections: [{ _type: "article", heading: "A", body: [old] }] }], fallbackPages).filter((p) => p.path === path);
    assert.deepEqual((page.sections[0] as unknown as { body: string[] }).body, [now], path);
    assert.ok(JSON.stringify(fallbackPages.find((p) => p.path === path)).includes(now), `built-in ${path}`);
  }
  const old = "to the Russian School for Math for $7 million Sublease of restaurant space for Caffe Nero 2,736 SF to Yum Corp. in Brighton, MA.";
  const [m] = mergeTeam([{ slug: { current: "steven-p-moskowitz" }, bio: [old] }], fallbackTeam);
  assert.deepEqual(m.bio, ["to the Russian School for Math for $7 million, and the sublease of restaurant space for Caffe Nero, 2,736 SF, to Yum Corp. in Brighton, MA."]);
});

test("the built-in text holds none of the slips", () => {
  const walk = (v: unknown): void => {
    if (typeof v === "string") assert.equal(mendSlips(v), v);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(fallbackPages);
  walk(fallbackTeam);
});

test("other words are left alone", () => {
  for (const s of ["- **Cap Rates:** Low", "- **Class A**s", "Rates:**High** demand", "- **Ponce de Leon Blvd -** A hub", "Virginia is a hub of growth and innovation.", "Contact us today", "**Bold:**text outside a list", ""]) assert.equal(mendSlips(s), s);
});
