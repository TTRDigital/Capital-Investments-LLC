// Page additions from TTR OS (TTR-4331): the site applies a published addition inside the page's own template, and nothing
// changes without one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { additionArticles, additionPath, applyToPage, applyToRich, asAddition, hasAddition, insertIndex, PAGE_ADDITION_QUERY, replaceInPara, type PageAdditionDoc } from "./page-addition.ts";
import { additionTest, additionTestsOn } from "./addition-test.ts";
import { fallbackPages } from "./data/pages.ts";
import type { ArticleSection, IntroSection, Page } from "./types.ts";

const maryland = fallbackPages.find((p) => p.path === "/locations/maryland/")!;
const span = (text: string, marks: string[] = []) => ({ _type: "span", text, marks });

test("no addition, or one with nothing in it: every built-in page is the same object, untouched", () => {
  const empties: (PageAdditionDoc | null | undefined)[] = [
    null,
    undefined,
    { path: "/x/" },
    { path: "/x/", h1: "  ", leadSentence: "", firstSentence: { from: "", to: "" }, sections: [] },
    { path: "/x/", firstSentence: { from: "Only from", to: "" } },
    { path: "/x/", sections: [{ heading: "" , bullets: ["no heading"] }, { heading: "A heading with nothing under it" }] },
  ];
  for (const add of empties) {
    assert.equal(hasAddition(add), false, JSON.stringify(add));
    for (const p of fallbackPages) assert.equal(applyToPage(p, add), p, p.path);
    assert.deepEqual(applyToRich(["A paragraph."], add), ["A paragraph."]);
  }
});

test("an addition whose sentence is not on the page changes nothing but what it has", () => {
  const p = applyToPage(maryland, { path: maryland.path, firstSentence: { from: "words that are not on this page", to: "New words." } });
  assert.deepEqual(p, maryland, "a stale draft never garbles the page");
});

test("the H1 goes into the page's own H1: the hero, the legal heading, the home banner", () => {
  const p = applyToPage(maryland, { h1: "Commercial Real Estate in **Bethesda**, Maryland" });
  assert.equal((p.sections[0] as { heading: string }).heading, "Commercial Real Estate in Bethesda, Maryland", "plain words, no marks");
  assert.deepEqual(p.sections.slice(1), maryland.sections.slice(1));
  assert.equal(p.title, maryland.title, "breadcrumbs and /cms name stay");
  const legal = fallbackPages.find((x) => x.sections[0]?._type === "legal")!;
  assert.equal((applyToPage(legal, { h1: "Privacy" }).sections[0] as { heading: string }).heading, "Privacy");
  const home = fallbackPages.find((x) => x.path === "/")!;
  const h = applyToPage(home, { h1: "Commercial Real Estate in Miami and Washington, DC" }).sections[0] as { h1?: string; heading: string };
  assert.equal(h.h1, "Commercial Real Estate in Miami and Washington, DC");
  assert.equal(h.heading, (home.sections[0] as { heading: string }).heading, "the home banner's own heading field is left alone");
});

test("the opening words: one sentence swapped across marks, or a lead sentence in front; the rest stays", () => {
  const intro = maryland.sections[1] as IntroSection;
  const p = applyToPage(maryland, {
    firstSentence: { from: "we deliver tailored commercial real estate services in Maryland", to: "we deliver tailored commercial real estate services in Bethesda and across Maryland" },
  });
  const t = (p.sections[1] as IntroSection).text;
  assert.match(t[0], /services in Bethesda and across Maryland, guiding clients/);
  assert.deepEqual(t.slice(1), intro.text.slice(1));
  assert.equal(p.sections.length, maryland.sections.length);
  const lead = applyToPage(maryland, { leadSentence: "Bethesda owners call us first." });
  assert.equal((lead.sections[1] as IntroSection).text[0], `Bethesda owners call us first. ${intro.text[0]}`);
  assert.equal(replaceInPara("See **our team** and [the offices](/offices/) today.", "our team and the", "people at our"), "See people at our [offices](/offices/) today.");
  assert.equal(replaceInPara("Know the _Miami 21 zoning code_ well.", "Miami 21 zoning code", "zoning rules"), "Know the _zoning rules_ well.");
  assert.equal(replaceInPara("Nothing here.", "missing", "x"), null);
  assert.equal(replaceInPara("Call **our office in Miami** now.", "office in Miami now", "team today"), "Call **our** team today.");
});

test("added sections are the site's own article sections, before the questions, else before the closing call to action", () => {
  const add: PageAdditionDoc = {
    sections: [
      {
        _key: "abc-0",
        heading: "Offices in **Bethesda**",
        body: [
          { _type: "block", style: "normal", markDefs: [{ _key: "l", _type: "link", href: "/services/property-management/" }], children: [span("We manage "), span("offices", ["strong"]), span(" and "), span("more", ["l"]), span(".")] },
          { _type: "block", style: "h3", children: [span("A sub-heading")] },
          { _type: "block", listItem: "bullet", children: [span("One")] },
          { _type: "block", listItem: "number", children: [span("First")] },
          { _type: "block", style: "normal", markDefs: [{ _key: "bad", _type: "link", href: "javascript:alert(1)" }], children: [span("unsafe link", ["bad"])] },
        ],
        bullets: ["Near the Metro", null, ""],
        cards: [{ title: "Valuation", text: "What it is worth.", href: "/services/valuation-consultation/" }, { title: "Elsewhere", href: "https://example.com/" }],
      },
    ],
  };
  const [a] = additionArticles(add.sections);
  assert.deepEqual(a, {
    _type: "article",
    _key: "ttr-add-abc-0",
    heading: "Offices in Bethesda",
    body: ["We manage **offices** and [more](/services/property-management/).", "## A sub-heading", "- One", "1. First", "unsafe link", "- Near the Metro", "- [Valuation](/services/valuation-consultation/): What it is worth.", "- **Elsewhere**"],
  });
  const p = applyToPage(maryland, add);
  const types = p.sections.map((s) => s._type);
  assert.deepEqual(types, [...maryland.sections.map((s) => s._type).slice(0, -1), "article", "cta"], "before the closing call to action");
  const withFaq: Page = { ...maryland, sections: [maryland.sections[0], { _type: "faq", heading: "FAQ", items: [] }, { _type: "cta", heading: "Call", text: [], button: { label: "x", href: "/" } }] };
  assert.equal(insertIndex(withFaq.sections), 1);
  assert.deepEqual(applyToPage(withFaq, add).sections.map((s) => s._type), ["hero", "article", "faq", "cta"]);
  assert.equal(insertIndex([maryland.sections[0]]), 1, "no questions or call to action: at the end");
  assert.ok(p.sections.filter((s) => s._type === "article").every((s) => (s as ArticleSection).heading));
});

test("posts and profiles: opening words and added sections in the text", () => {
  const out = applyToRich(["_By Reza_", "First words here.", "More."], { leadSentence: "New lead.", sections: [{ heading: "Added", body: ["Text."] }] });
  assert.deepEqual(out, ["_By Reza_", "New lead. First words here.", "More.", "## Added", "Text."]);
});

test("one addition per address, read published-only by its path", () => {
  assert.equal(additionPath("locations/maryland"), "/locations/maryland/");
  assert.equal(additionPath("/"), "/");
  assert.equal(additionPath(""), "/");
  assert.match(PAGE_ADDITION_QUERY, /_type == "pageAddition" && path == \$path/);
  assert.equal(asAddition([{}]), null);
  assert.equal(asAddition("x"), null);
  const src = readFileSync(new URL("./content.ts", import.meta.url), "utf8");
  assert.match(src, /getPageAddition = cache\(async \(path: string\)[\s\S]*PAGE_ADDITION_QUERY, \{ path: additionPath\(path\) \}, \["pageAddition"\]/);
  const pages = readFileSync(new URL("../app/(site)/[[...slug]]/page.tsx", import.meta.url), "utf8");
  assert.match(pages, /const page = applyToPage\(own, add\);/);
});

test("the two test addresses exist on previews only, never on the live site", () => {
  assert.equal(additionTestsOn({ VERCEL_ENV: "production", TTR_ADDITION_TEST: "1" }), false);
  assert.equal(additionTestsOn({}), false);
  assert.equal(additionTestsOn({ VERCEL_ENV: "preview" }), true);
  assert.equal(additionTest("/ttr-addition-test/", { VERCEL_ENV: "production" }), null);
  assert.equal(additionTest("/locations/maryland/", { VERCEL_ENV: "preview" }), null);
  const full = additionTest("/ttr-addition-test/", { VERCEL_ENV: "preview" })!;
  assert.equal(full.base, "/locations/maryland/");
  const p = applyToPage(maryland, full.add);
  assert.match((p.sections[0] as { heading: string }).heading, /^TTR Test Addition/);
  assert.match((p.sections[1] as IntroSection).text[0], /Bethesda and across Maryland/, "the test's sentence is on the page");
  assert.equal(p.sections.filter((s) => s._key?.startsWith("ttr-add-")).length, 2);
  const empty = additionTest("/ttr-addition-empty/", { VERCEL_ENV: "preview" })!;
  assert.equal(applyToPage(maryland, empty.add), maryland, "nothing approved shows nothing");
});
