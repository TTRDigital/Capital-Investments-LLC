// The SEO fields kept in seo/overrides.json (TTR-5955): which entry a page gets, when its structured data replaces the site's own,
// and which pictures get alt text from the file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { altFor, overrideFor, overrideSchema, overrides, pagesWithSchema, pictureKey, type SeoOverrides } from "./seo-overrides.ts";

const BUSINESS = { "@context": "https://schema.org", "@type": "RealEstateAgent", name: "A" };
const GRAPH = { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: "B" }] };
const file = (pages: SeoOverrides["pages"]): SeoOverrides => ({ version: 1, pages });

test("the file in the repo is one the site can read: page addresses and valid structured data", () => {
  assert.equal(overrides.version, 1);
  assert.equal(typeof overrides.pages, "object");
  for (const [path, entry] of Object.entries(overrides.pages)) {
    assert.match(path, /^\//, path);
    if (entry.jsonLd) assert.ok(overrideSchema(entry), `${path}: structured data`);
  }
});

test("a page gets its own entry, with or without the slash, and no other page's", () => {
  const f = file({ "/": { title: "Home" }, "/services/": { title: "Services" }, "/services/property-management": { title: "PM" } });
  assert.equal(overrideFor("/", f).title, "Home");
  assert.equal(overrideFor("/services", f).title, "Services");
  assert.equal(overrideFor("/services/", f).title, "Services");
  assert.equal(overrideFor("/services/property-management/", f).title, "PM");
  assert.deepEqual(overrideFor("/services/leasing/", f), {});
  assert.deepEqual(overrideFor("/anything/", file({})), {});
});

test("structured data: one block, a list, and a list with an @graph block", () => {
  for (const v of [BUSINESS, GRAPH, [BUSINESS, { "@type": "BreadcrumbList" }], [BUSINESS, GRAPH]]) assert.deepEqual(overrideSchema({ jsonLd: JSON.stringify(v) }), v);
});

test("structured data that isn't valid is left out, so the page keeps its own", () => {
  for (const bad of ["", "not json", "{}", "[]", "null", "7", '{"name":"no type"}', '[{"@type":"WebPage"},{"name":"x"}]', '{"@graph":[]}', '{"@graph":[{"name":"x"}]}']) {
    assert.equal(overrideSchema({ jsonLd: bad }), null, bad);
  }
  assert.equal(overrideSchema({ title: "Only a title" }), null);
  const f = file({ "/": { jsonLd: JSON.stringify(BUSINESS) }, "/about/": { jsonLd: "not json" }, "/contact/": { title: "T" }, "/services/": { jsonLd: JSON.stringify([GRAPH]) } });
  assert.deepEqual(pagesWithSchema(f), ["/", "/services"]);
});

test("one photo has one key under each of its addresses", () => {
  assert.equal(pictureKey("/images/team/group.jpg"), pictureKey("/_img/images/team/group-1920.webp"));
  assert.equal(pictureKey("https://www.capitalinvestmentllc.com/_img/images/team/group-640.webp"), pictureKey("/images/team/group.jpg"));
  const cdn = "https://cdn.sanity.io/images/p/production/abc-800x600.jpg";
  assert.equal(pictureKey(`${cdn}?w=1920&q=82&fit=max&auto=format`), cdn);
  assert.notEqual(pictureKey("/images/team/group.jpg"), pictureKey("/images/team/group-2.jpg"));
});

test("alt text goes only to a photo that has none; its own alt text always stays", () => {
  const f = file({ "/": { alt: { "/_img/images/team/group-1920.webp": "The Capital team", "https://cdn.sanity.io/images/p/production/abc.jpg": "An office building" } } });
  assert.equal(altFor("Its own text", ["/images/team/group.webp"], f), "Its own text");
  assert.equal(altFor("", ["/images/team/group.webp"], f), "The Capital team");
  assert.equal(altFor(undefined, ["https://cdn.sanity.io/images/p/production/abc.jpg"], f), "An office building");
  assert.equal(altFor(null, ["/images/other.jpg"], f), "");
  assert.equal(altFor("", ["/images/team/group.webp"], file({})), "");
});

test("every page prints its structured data from the file", () => {
  const pages = ["app/(site)/[[...slug]]/page.tsx", "app/(site)/team/[slug]/page.tsx", "app/(site)/blog/page.tsx", "app/(site)/blog/[slug]/page.tsx"];
  for (const p of pages) assert.match(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), /<PageJsonLd path=/, p);
  assert.match(readFileSync(new URL("../components/layout/SiteShell.tsx", import.meta.url), "utf8"), /<JsonLd /, "the layout's blocks go through JsonLd");
});
