import { test } from "node:test";
import assert from "node:assert/strict";
import { loadDocs, memberId, pageDocs, pageId, renderedPages, renderedTeam, teamDocs } from "./load-docs.ts";
import { mergePages, mergeTeam } from "./cms.ts";
import { withAreaLinks, withTeamBanners } from "./hero-override.ts";
import { applyMemberTitles, fixDavidTitle } from "./title-override.ts";
import { applyTeamOrder } from "./team-order.ts";
import { fallbackPages } from "./data/pages.ts";
import { fallbackTeam } from "./data/team.ts";
import { pageJsonLd, seoSchema, teamJsonLd, trail } from "./page-schema.ts";

/*
 * TTR-3851: the loaded documents, read back by the site's own code (lib/cms.ts + the overrides in lib/content.ts),
 * must give exactly the pages and team the site renders today with no documents. Only Sanity's bookkeeping
 * (_key, the member _type of list items) may be added.
 */

type Loose = Record<string, unknown>;
/**
 * Drops what the documents add and the site never reads: _key everywhere, _type everywhere but on sections,
 * and empty strings (Sanity keeps no empty values; lib/merge.ts drops them too, and React renders "" as nothing).
 */
function bare(v: unknown, isSection = false): unknown {
  if (Array.isArray(v)) return v.map((x) => bare(x));
  if (!v || typeof v !== "object") return v;
  const out: Loose = {};
  for (const [k, x] of Object.entries(v as Loose)) {
    if (k === "_key" || (k === "_type" && !isSection) || x === "") continue;
    out[k] = k === "sections" && Array.isArray(x) ? x.map((sec) => bare(sec, true)) : bare(x);
  }
  return out;
}

/** Paths where two values differ, for a readable failure. */
function diff(a: unknown, b: unknown, at = "", out: string[] = []): string[] {
  if (out.length > 20) return out;
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object") {
    for (const k of new Set([...Object.keys(a as Loose), ...Object.keys(b as Loose)])) diff((a as Loose)[k], (b as Loose)[k], `${at}.${k}`, out);
    return out;
  }
  out.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} != ${JSON.stringify(b)?.slice(0, 80)}`);
  return out;
}

/** What Sanity returns for the site's queries: published documents ordered by `order`, ties in any order (here: reversed), as JSON. */
const served = (docs: Loose[]) => JSON.parse(JSON.stringify([...docs].reverse().sort((a, b) => Number(a.order) - Number(b.order)))) as Loose[];

test("one document per page and team profile, ids from the address", () => {
  const docs = loadDocs();
  assert.equal(docs.length, fallbackPages.length + fallbackTeam.length);
  assert.equal(new Set(docs.map((d) => d._id)).size, docs.length);
  assert.deepEqual(pageDocs().map((d) => d._id), fallbackPages.map((p) => pageId(p.path)));
  assert.deepEqual(teamDocs().map((d) => d._id).sort(), fallbackTeam.map((m) => memberId(m.slug)).sort());
  assert.equal(pageId("/"), "page-home");
  assert.equal(pageId("/services/property-management/"), "page-services--property-management");
  for (const d of docs) assert.match(d._id, /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/, d._id);
});

test("the same content gives the same documents", () => {
  assert.equal(JSON.stringify(loadDocs()), JSON.stringify(loadDocs()));
});

test("every list item has a key unique in its list", () => {
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) {
      const objs = v.filter((x) => x && typeof x === "object") as Loose[];
      const keys = objs.map((x) => x._key);
      assert.ok(keys.every((k) => typeof k === "string" && k), `missing _key at ${at}`);
      assert.equal(new Set(keys).size, keys.length, `duplicate _key at ${at}`);
      v.forEach((x, i) => walk(x, `${at}[${i}]`));
    } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Loose)) walk(x, `${at}.${k}`);
  };
  for (const d of loadDocs()) walk(d, d._id);
});

test("pages read back from the documents are the pages the site renders today", () => {
  const today = renderedPages();
  const back = withAreaLinks(withTeamBanners(fixDavidTitle(mergePages(served(pageDocs()), fallbackPages))));
  assert.equal(back.length, today.length);
  for (const p of today) {
    const b = back.find((x) => x.path === p.path);
    assert.ok(b, p.path);
    // `order` holds the list position in the documents (lib/load-docs.ts); the order itself is checked below.
    const { seo: s1, ...a1 } = { ...p, order: 0 };
    const { seo: s2, ...b1 } = { ...b, order: 0 };
    const d = diff(bare(a1), bare(b1));
    assert.deepEqual(d, [], `${p.path}\n${d.join("\n")}`);
    assert.deepEqual(bare({ ...s2, schema: undefined }), bare({ ...s1, schema: undefined }), `${p.path} seo`);
  }
  assert.deepEqual(back.map((p) => p.path), today.map((p) => p.path), "page order");
});

test("team profiles read back from the documents are the profiles the site renders today", () => {
  const today = renderedTeam();
  const back = applyMemberTitles(applyTeamOrder(mergeTeam(served(teamDocs()), fallbackTeam)));
  assert.deepEqual(back.map((m) => m.slug), today.map((m) => m.slug), "team order");
  for (const m of today) {
    const b = back.find((x) => x.slug === m.slug)!;
    const d = diff(bare({ ...m, seo: { ...m.seo, schema: undefined } }), bare({ ...b, seo: { ...b.seo, schema: undefined } }));
    assert.deepEqual(d, [], `${m.slug}\n${d.join("\n")}`);
  }
});

test("seo.schema holds the JSON-LD each page builds today", () => {
  const pages = renderedPages();
  const docs = pageDocs();
  for (const p of pages) {
    const doc = docs.find((d) => d._id === pageId(p.path))!;
    assert.deepEqual(seoSchema(doc.seo as { schema?: string }), pageJsonLd(p, trail(p, pages)).length ? pageJsonLd(p, trail(p, pages)) : null, p.path);
  }
  for (const m of renderedTeam()) {
    const doc = teamDocs().find((d) => d._id === memberId(m.slug))!;
    assert.deepEqual(seoSchema(doc.seo as { schema?: string }), teamJsonLd(m), m.slug);
  }
});

test("seo.schema that is empty or not JSON is ignored (the page builds its own)", () => {
  assert.equal(seoSchema({ schema: "" }), null);
  assert.equal(seoSchema({ schema: "{not json" }), null);
  assert.equal(seoSchema({ schema: "[]" }), null);
  assert.deepEqual(seoSchema({ schema: '{"@type":"Thing"}' }), [{ "@type": "Thing" }]);
});
