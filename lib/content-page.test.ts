import { test } from "node:test";
import assert from "node:assert/strict";
import { accentLast, contentPageParts, isContentPage, linksIn, openingIndex, pick, relatedServicePath, splitFaq, toBlocks, toRuns } from "./content-page.ts";
import { fallbackPages } from "./data/pages.ts";
import type { Page } from "./types.ts";

const BUILT_IN = new Set(fallbackPages.map((p) => p.path));

const draft = (path: string, title: string, sections: Page["sections"]): Page => ({ path, title, group: "company", order: 99, seo: { title, description: "" }, sections });

const ttrOsPage = draft("/tenant-representation-guide/", "Tenant Representation: A Guide for Businesses Leasing Space", [
  { _type: "hero", heading: "Tenant Representation: A Guide for Businesses Leasing Space" },
  { _type: "article", heading: "What tenant representation is", body: ["First paragraph.", "## A sub-heading", "More text."] },
  { _type: "article", heading: "How to choose a broker", body: ["Second part with a [link](/services/valuation-consultation/)."] },
  { _type: "faq", heading: "FAQ", items: [{ question: "Q?", answer: ["A."] }] },
]);

test("a new page made only of text sections is a TTR OS page", () => {
  assert.equal(isContentPage(ttrOsPage, BUILT_IN), true);
});

test("the site's own pages never use the new template", () => {
  for (const p of fallbackPages) assert.equal(isContentPage(p, BUILT_IN), false, p.path);
  // Even a built-in path that Sanity reduced to text keeps its own sections.
  const legal = { ...fallbackPages.find((p) => p.path === "/locations/virginia/")!, sections: [{ _type: "article" as const, heading: "x", body: ["y"] }] };
  assert.equal(isContentPage(legal, BUILT_IN), false);
});

test("a new page designed in /cms keeps its own sections", () => {
  const designed = draft("/new-designed/", "New", [...ttrOsPage.sections, { _type: "cta", heading: "h", text: [], button: { label: "Let's Chat", href: "#chat" } }, { _type: "panel", heading: "p", text: [], items: [] }]);
  assert.equal(isContentPage(designed, BUILT_IN), false);
  assert.equal(isContentPage(draft("/hero-only/", "Hero only", [{ _type: "hero", heading: "x" }]), BUILT_IN), false);
});

test("one long article is cut at its sub-headings; several articles stay as they are", () => {
  assert.deepEqual(toBlocks([{ _type: "article", heading: "Intro", body: ["a", "## Two", "b", "- c", "## Three", "d"] }]), [
    { heading: "Intro", body: ["a"] },
    { heading: "Two", body: ["b", "- c"] },
    { heading: "Three", body: ["d"] },
  ]);
  const two = toBlocks(ttrOsPage.sections.filter((s) => s._type === "article") as never);
  assert.equal(two.length, 2);
  assert.deepEqual(two[0].body, ["First paragraph.", "## A sub-heading", "More text."]);
});

test("every word of the text is kept", () => {
  const body = ["a", "## Two", "b", "## Three", "d"];
  const blocks = toBlocks([{ _type: "article", heading: "", body }]);
  assert.deepEqual(blocks.flatMap((b) => [b.heading ? `## ${b.heading}` : null, ...b.body]).filter(Boolean), body);
});

test("the matching service comes from the text's links first, then the page's subject", () => {
  assert.equal(relatedServicePath({ path: "/x/", title: "Tenant guide" }, ["/services/valuation-consultation/"]), "/services/valuation-consultation/");
  assert.equal(relatedServicePath({ path: "/tenant-representation-guide/", title: "" }), "/services/landlord-and-tenant-representation/");
  assert.equal(relatedServicePath({ path: "/commercial-property-valuation-consultation/", title: "" }), "/services/valuation-consultation/");
  assert.equal(relatedServicePath({ path: "/commercial-real-estate-investment-firm/", title: "" }), "/services/investment-sales-and-acquisition-services/");
  assert.equal(relatedServicePath({ path: "/about-miami/", title: "Miami" }), "/services/");
  assert.deepEqual(linksIn(["See [a](/a/) and [b](https://x.com) and [a](/a/) and [c](/c/)"]), ["/a/", "/c/"]);
});

test("the template borrows the site's own photo, trust points and service cards", () => {
  const parts = contentPageParts(ttrOsPage, fallbackPages);
  const home = fallbackPages.find((p) => p.path === "/")!.sections.find((s) => s._type === "homeHero");
  assert.equal(parts.hero.heading, "Tenant Representation: A Guide for Businesses Leasing Space");
  // The valuation page's banner is the team photo on white, so the home banner's dark city photo is used.
  assert.deepEqual(parts.hero.image, home?._type === "homeHero" ? home.image : undefined);
  assert.equal(parts.hero.breadcrumbs, true);
  assert.ok((parts.hero.overlay ?? 0) >= 0.4);
  assert.equal(parts.services[0].href, "/services/valuation-consultation/");
  assert.equal(parts.services.length, 5);
  assert.ok(parts.trust.length > 0);
  assert.equal(parts.faqs.length, 1);
});

test("a page's own hero photo wins", () => {
  const img = { src: "/own.webp", alt: "Own", width: 10, height: 10 };
  const parts = contentPageParts(draft("/x/", "X", [{ _type: "hero", heading: "X", image: img, overlay: 0.3 }, { _type: "article", heading: "a", body: ["b"] }]), fallbackPages);
  assert.equal(parts.hero.image, img);
  assert.equal(parts.hero.overlay, 0.3);
});

test("headings get the site's copper accent on their last word, with no words added", () => {
  assert.equal(accentLast("Our Services"), "Our *Services*");
  assert.equal(accentLast("Downtown DC - The Business and Policy Hub"), "Downtown DC - The Business and Policy *Hub*");
  assert.equal(accentLast("FAQ"), "*FAQ*");
  assert.equal(accentLast("Your Experts in *Washington*"), "Your Experts in *Washington*");
  assert.equal(accentLast(""), "");
  assert.equal(accentLast("What a Firm Does?").replace(/\*/g, ""), "What a Firm Does?");
});

test("the dark Track Record band comes from the home page", () => {
  const parts = contentPageParts(ttrOsPage, fallbackPages);
  assert.equal(parts.stats?._type, "stats");
  assert.ok(parts.stats?.image?.src);
});

test("a dark city banner from the matching service page is kept", () => {
  const sales = fallbackPages.find((p) => p.path === "/services/investment-sales-and-acquisition-services/")!.sections.find((s) => s._type === "hero");
  const parts = contentPageParts(draft("/how-to-sell/", "How to sell", [{ _type: "hero", heading: "How to sell" }, { _type: "article", heading: "a", body: ["b"] }]), fallbackPages);
  assert.deepEqual(parts.hero.image, sales?._type === "hero" ? sales.image : undefined);
});

test("only the TTR OS template carries the design mark (TTR-3659)", async () => {
  const { readdir, readFile } = await import("node:fs/promises");
  const { DESIGN_ATTR } = await import("./content-page.ts");
  assert.deepEqual(DESIGN_ATTR, { "data-ttr-design": "capital-v2" });
  const users: string[] = [];
  for (const dir of ["app", "components", "lib"]) {
    for (const f of await readdir(dir, { recursive: true })) {
      if (!/\.(tsx?|css)$/.test(f) || f.endsWith(".test.ts")) continue;
      const src = await readFile(`${dir}/${f}`, "utf8");
      if (src.includes("data-ttr-design") || /\bDESIGN_ATTR\b/.test(src)) users.push(`${dir}/${f}`);
    }
  }
  // Defined in lib/content-page.ts and used only by the template, which only TTR OS pages render.
  assert.deepEqual(users.sort(), ["app/(site)/[[...slug]]/page.tsx", "lib/content-page.ts"]);
});

test("the FAQ TTR OS writes as text becomes accordion items, and nothing is dropped (TTR-3659)", () => {
  const blocks = [
    { heading: "Overview", body: ["Lead."] },
    { heading: "Frequently asked questions", body: [] },
    { heading: "What is it?", body: ["An answer."] },
    { heading: "Is it free?", body: ["No.", "More."] },
    { heading: "Next steps", body: ["Call us."] },
  ];
  const r = splitFaq(blocks);
  assert.equal(r.faqHeading, "Frequently asked questions");
  assert.deepEqual(r.faqs, [{ question: "What is it?", answer: ["An answer."] }, { question: "Is it free?", answer: ["No.", "More."] }]);
  assert.deepEqual(r.blocks.map((b) => b.heading), ["Overview", "Next steps"]);
  assert.deepEqual(splitFaq([{ heading: "A", body: ["b"] }]).faqs, []);
});

test("short lines after a line ending in ':' read as a list; other text stays as it is", () => {
  const runs = toRuns(["That includes:", "One thing.", "Another thing.", "A third thing.", "If you have never read a commercial lease before, the language can feel dense. Having someone walk through it with you makes it easier to see what you are agreeing to."]);
  assert.deepEqual(runs.map((r) => [r.list, r.paras.length]), [[false, 1], [true, 3], [false, 1]]);
  assert.deepEqual(toRuns(["Plain.", "Also plain."]), [{ list: false, paras: ["Plain.", "Also plain."] }]);
  assert.deepEqual(toRuns(["Only one:", "item"]).map((r) => r.list), [false]);
  assert.deepEqual(toRuns(["- a", "- b"]), [{ list: true, paras: ["a", "b"] }]);
  // Every word is kept.
  const paras = ["Ask:", "x?", "y?", "z?", "A good representative will be happy to answer all of these plainly, and more besides that too ok."];
  assert.deepEqual(toRuns(paras).flatMap((r) => r.paras), paras);
});

test("photos are picked the same way every time for a page", () => {
  assert.deepEqual(pick([1, 2, 3], "/a/", 2), pick([1, 2, 3], "/a/", 2));
  assert.equal(new Set(pick([1, 2, 3], "/b/", 3)).size, 3);
  assert.equal(openingIndex([{ heading: "Only heading", body: [] }, { heading: "x", body: ["text"] }]), 1);
});

test("the template uses only the firm's own photos, never stock pictures or ones with the old arrow button", async () => {
  const { SECTION_PHOTOS, SERVICE_PHOTOS, TEAM_PHOTO } = await import("./data/content-page.ts");
  const all = [...SECTION_PHOTOS, ...Object.values(SERVICE_PHOTOS), TEAM_PHOTO].map((i) => i.src);
  for (const src of all) assert.ok(!src.startsWith("/images/services/") && !/team-at-event|two-professionals|miami-team|conference-room\.webp/.test(src), src);
});

test("a TTR OS page becomes the service pages' own sections, every word kept (TTR-3766)", async () => {
  const { asServiceSections } = await import("./content-page.ts");
  const page = draft("/tenant-representation-washington/", "Tenant Representation", [
    { _type: "hero", heading: "Tenant Representation" },
    { _type: "article", heading: "Overview", body: ["Lead."] },
    { _type: "article", heading: "Who can it help?", body: ["That includes:", "A business.", "A tenant.", "A company."] },
    { _type: "article", heading: "How it works", body: ["Steps."] },
    { _type: "article", heading: "Frequently asked questions", body: [] },
    { _type: "article", heading: "What is it?", body: ["An answer."] },
    { _type: "article", heading: "Is it free?", body: ["No."] },
  ]);
  const out = asServiceSections(page, { consultationHeading: "Request a consultation", consultationText: "Leave your name." });
  assert.deepEqual(out.map((s) => s._type), ["hero", "intro", "splitStack", "faq", "reviews", "cta"]);
  const split = out[2] as Extract<typeof out[number], { _type: "splitStack" }>;
  assert.equal(split.rows.length, 2);
  assert.deepEqual(split.rows[0].items.map((i) => i.title), ["A business.", "A tenant.", "A company."]);
  const photos = out.flatMap((s) => (s._type === "intro" ? [s.image.src] : s._type === "splitStack" ? s.rows.map((r) => r.image?.src ?? "") : []));
  assert.equal(new Set(photos).size, photos.length, "no photo twice");
  for (const src of photos) assert.ok(src && !/team-at-event|two-professionals|miami-team|\/services\//.test(src), src);
});
