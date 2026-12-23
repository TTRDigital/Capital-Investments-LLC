import { test } from "node:test";
import assert from "node:assert/strict";
import { DELETED_PATH, withDec21Edits } from "./client-edits-dec21.ts";
import { mergePages } from "./cms.ts";
import { fallbackPages } from "./data/pages.ts";
import { fallbackSettings } from "./data/site.ts";
import { withAboutLinks } from "./about-link.ts";
import { pageDocs, renderedPages } from "./load-docs.ts";
import { seoSchema } from "./page-schema.ts";
import { resolve } from "./redirect.ts";
import type { Page } from "./types.ts";

type Loose = Record<string, unknown>;
const MIAMI = "/locations/miami-florida/";
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const text = (pages: Page[], path: string) => JSON.stringify(pages.find((p) => p.path === path));

const WHO = "Capital Investment was founded in 2014 by attorney Reza Sabaii, Esq., who is the CEO and Principal Broker.";
const OLD = "The firm is attorney-owned with in-house legal review, and it focuses on commercial property in D.C., Virginia and Miami.";
const KEPT = "Agents who join work within that approach.";
const faq = (...answer: string[]) => ({ _type: "faq", _key: "q", heading: "Questions", items: [{ _key: "a", question: "Who leads the firm?", answer }, { _key: "b", question: "How do I express interest?", answer: ["Call us."] }] });
const careers = (section: unknown, seo: unknown = {}) => ({ _id: "page-careers", _type: "page", path: "/careers/", sections: [section], seo });

/** Sanity as it was loaded on December 8: today's documents with the old words, the old page and its link. */
function oldDocs(): Loose[] {
  const back = (s: string) => s.replace("in business and financial growth", "in financial growth and wealth management").replace("founded by attorney Reza Sabaii in 2014,", "founded by Attorney Reza Sabaii in 2014,").replace("MAIN OFFICE Locations", "Two Convenient Locations");
  const docs = copy(pageDocs()) as Loose[];
  const link = { _key: "gc", label: "Government Center Miami", href: DELETED_PATH };
  return [
    ...docs.map((d) => {
      if (d.path === "/") return JSON.parse(back(JSON.stringify(d))) as Loose;
      if (d.path === MIAMI) (d.sections as Loose[]).forEach((s) => s._type === "areaLinks" && (s.links as Loose[]).splice(3, 0, link));
      return d;
    }),
    { _id: "gc", _type: "page", path: DELETED_PATH, title: "Government Center Miami", group: "locations", order: 14, sections: [{ _type: "hero", heading: "Government Center" }] },
  ];
}

test("with Sanity's old words, the site shows exactly what it shows with the new ones", () => {
  const old = oldDocs();
  assert.match(JSON.stringify(old), /financial growth and wealth management.*founded by Attorney Reza.*Two Convenient Locations/, "the old words are there to replace");
  assert.deepEqual(mergePages(old, fallbackPages), mergePages(copy(pageDocs()), fallbackPages));
});

test("the new words are on Home, from Sanity and from the code", () => {
  for (const pages of [mergePages(oldDocs(), fallbackPages), mergePages(null, fallbackPages)]) {
    const home = text(pages, "/");
    for (const now of ["your trusted partner in business and financial growth. With over 50 years", "founded by attorney Reza Sabaii in 2014, offers", '"heading":"MAIN OFFICE Locations"']) assert.ok(home.includes(now), now);
    assert.doesNotMatch(home, /wealth management|by Attorney Reza|Two Convenient/);
  }
});

test("the Government Center page is in no list of pages and no menu, and its addresses go to the Miami page in one step", () => {
  for (const pages of [mergePages(oldDocs(), fallbackPages), renderedPages()]) assert.doesNotMatch(JSON.stringify(pages), /government.center/i);
  assert.doesNotMatch(JSON.stringify(withAboutLinks(fallbackSettings)), /government.center/i);
  const slug = DELETED_PATH.slice(MIAMI.length);
  for (const from of [DELETED_PATH, `/locations/${slug}`, `/${slug}`]) assert.deepEqual(resolve(from, "?gclid=1"), { status: 301, to: `${MIAMI}?gclid=1` });
  assert.deepEqual(resolve("/", "?page_id=2631"), { status: 301, to: MIAMI });
});

test("Careers: the sentence goes, in one paragraph or several, and the client's other words stay", () => {
  const answers: [string[], string][] = [
    [[`${WHO} ${OLD} ${KEPT}`], `${WHO} ${KEPT}`],
    [[`${WHO} ${OLD}`, KEPT], `${WHO}\n${KEPT}`],
    [[WHO, `${OLD} ${KEPT}`], `${WHO}\n${KEPT}`],
    [[WHO, OLD, KEPT], `${WHO}\n${KEPT}`],
    [[`${WHO} ${OLD}\n${KEPT}`], `${WHO}\n${KEPT}`],
  ];
  for (const [answer, want] of answers) {
    const [doc] = withDec21Edits([careers(faq(...answer))]) as { sections: ReturnType<typeof faq>[] }[];
    assert.equal(doc.sections[0].items[0].answer.map((p) => p.trim()).filter(Boolean).join("\n"), want);
    assert.deepEqual(doc.sections[0].items[1], faq().items[1]);
  }
});

test("Careers: the answer Google reads (seo.schema) changes with it and stays valid", () => {
  const ld = (answer: string) => [{ "@type": "FAQPage", mainEntity: [{ name: "Who leads the firm?", acceptedAnswer: { text: answer } }, { name: "Next?", acceptedAnswer: { text: KEPT } }] }];
  for (const [was, now] of [[`${WHO} ${OLD} ${KEPT}`, `${WHO} ${KEPT}`], [`${WHO} ${OLD}`, `${WHO} ${OLD}`]]) {
    const [doc] = withDec21Edits([careers(faq(), { schema: JSON.stringify(ld(was)) })]) as { seo: { schema: string } }[];
    assert.deepEqual(seoSchema(doc.seo), ld(now));
  }
});

test("new words, other words and other pages are left alone", () => {
  const now = copy(pageDocs()) as Loose[];
  assert.deepEqual(withDec21Edits(now), now);
  const own = [
    { path: "/", sections: [{ heading: "Two Convenient Locations in Florida", text: ["Your partner in wealth management.", "Attorney Reza Sabaii founded the firm."] }] },
    careers(faq(`${WHO} The firm is attorney-owned.`)),
    { path: "/about-us/", sections: [{ text: ["your trusted partner in financial growth and wealth management", "founded by Attorney Reza Sabaii in 2014", OLD] }] },
  ];
  assert.deepEqual(withDec21Edits(own), own);
});
