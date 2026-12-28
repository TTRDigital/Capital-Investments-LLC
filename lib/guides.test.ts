import { test } from "node:test";
import assert from "node:assert/strict";
import { guidesOf } from "./guides.ts";
import { withAboutLinks } from "./about-link.ts";
import { fallbackSettings } from "./data/site.ts";
import { fallbackPages } from "./data/pages.ts";
import type { Page } from "./types.ts";

const BUILT_IN = new Set(fallbackPages.map((p) => p.path));
const text = "To buy a commercial property, start with [clear goals](/services/) and **financing**.";
const page = (path: string, more: Partial<Page> = {}): Page => ({
  path, title: path, group: "company", order: 99, seo: { title: path, description: "" },
  sections: [{ _type: "hero", heading: `Title of ${path}` }, { _type: "article", heading: "Overview", body: [text] }],
  ...more,
});
const paths = (pages: Page[], newest?: string[]) => guidesOf(pages, BUILT_IN, newest).map((g) => g.path);

/** The pages TTR OS had saved by December 28, 2026. */
const GUIDES = [
  "how-buy-commercial-investment-property", "how-to-sell-a-commercial-investment-property", "tenant-representation-guide", "how-invest-commercial-real-estate",
  "commercial-real-estate-acquisition-process", "dc-commercial-real-estate-market-trends", "how-much-commercial-property-appraisal-cost", "commercial-investment-guide",
  "what-investment-sales-commercial-real-estate", "what-is-a-capital-investment-in-commercial-real-estate",
];
const OTHERS = [
  "brickell-office-space-for-lease", "commercial-investment-opportunities", "commercial-property-valuation-consultation", "commercial-property-valuation-consultation-leesburg",
  "commercial-real-estate-brokerage-bethesda", "commercial-real-estate-investment-companies", "commercial-real-estate-investment-firm", "commercial-real-estate-investment-opportunities",
  "investment-sales-bethesda", "investment-sales-tysons", "landlord-representation-washington", "office-space-for-lease-miami", "office-space-for-lease-tysons",
  "tenant-representation-bethesda", "tenant-representation-tysons", "tenant-representation-washington",
];

test("the ten guides are listed in their order; town, service and built-in pages are not", () => {
  const saved = [...OTHERS, ...[...GUIDES].sort()].map((s) => page(`/${s}/`));
  assert.deepEqual(paths([...fallbackPages, ...saved]), GUIDES.map((s) => `/${s}/`));
  assert.deepEqual(guidesOf([page("/how-we-work/")], new Set(["/how-we-work/"])), []);
});

test("a page kept out of search, or designed by hand, is not a guide", () => {
  const hidden = page("/how-to-lease/", { seo: { title: "", description: "", noIndex: true } });
  const designed = page("/what-we-do/", { sections: [{ _type: "panel", heading: "p", text: [], items: [] }] });
  assert.deepEqual(paths([hidden, designed]), []);
});

test("later guides come first, newest first, then the first ten in their order", () => {
  const pages = ["/tenant-representation-guide/", "/how-old/", "/how-buy-commercial-investment-property/", "/why-new/"].map((p) => page(p));
  assert.deepEqual(paths(pages, ["/why-new/", "/tenant-representation-guide/", "/how-old/"]), ["/why-new/", "/how-old/", "/how-buy-commercial-investment-property/", "/tenant-representation-guide/"]);
});

test("the card shows the page's own heading and first paragraph, without markup or author lines", () => {
  const body = ["Written by Reza Sabaii, Esq.", "_By The Capital Investment team_", "## Start", text];
  const [g] = guidesOf([page("/how-to-buy/", { sections: [{ _type: "hero", heading: "How to *Buy*" }, { _type: "article", heading: "", body }] })], BUILT_IN);
  assert.equal(g.title, "How to Buy");
  assert.equal(g.excerpt, "To buy a commercial property, start with clear goals and financing.");
  assert.equal(guidesOf([page("/how-to-buy/", { sections: [{ _type: "article", heading: "x", body: [] }] })], BUILT_IN)[0].excerpt, undefined);
});

test("Blog is the last link under About, once", () => {
  const twice = withAboutLinks(withAboutLinks(fallbackSettings));
  const about = twice.menu.find((m) => m.label === "About")?.children?.map((c) => c.href) ?? [];
  assert.equal(about.at(-1), "/blog/");
  assert.equal(about.filter((h) => h === "/blog/").length, 1);
});
