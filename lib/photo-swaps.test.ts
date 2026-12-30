import { test } from "node:test";
import assert from "node:assert/strict";
import { swapsFromCms, applyPhotoSwaps, applyTextSwaps, applySwaps, photosOn, NO_SWAPS } from "./photo-swaps.ts";
import { fallbackPages } from "./data/pages.ts";
import type { Section } from "./types.ts";

const img = (src: string) => ({ src, alt: "Office", width: 800, height: 600 });
const page = [
  { _type: "hero", heading: "Our three offices in Maryland", image: img("/images/a.webp") },
  { _type: "intro", heading: "Who we are", text: ["We help owners sell their buildings for more.", "## A sub-heading stays the same words"], image: img("/images/b.webp"), button: { label: "Talk with us today", href: "/contact/" } },
  { _type: "faq", heading: "Questions", items: [{ question: "We help owners sell their buildings for more?", answer: ["We help owners sell their buildings for more."] }] },
] as unknown as Section[];

test("no swaps: the page is exactly as built", () => {
  assert.deepEqual(applySwaps(page, NO_SWAPS), page);
  for (const p of fallbackPages) assert.deepEqual(applySwaps(p.sections, NO_SWAPS), p.sections, p.path);
});

test("a photo swap: that photo only, its own size, the built-in alt text, and its place for the editing bar", () => {
  const out = applyPhotoSwaps(page, [{ key: "k1", from: "/images/b.webp", image: { src: "https://cdn.sanity.io/images/p/production/abc-1200x900.jpg", alt: "", width: 1200, height: 900 } }]) as unknown as Record<string, any>[];
  assert.deepEqual(out[1].image, { src: "https://cdn.sanity.io/images/p/production/abc-1200x900.jpg", alt: "Office", width: 1200, height: 900, ttrField: 'swaps[_key=="k1"].image' });
  assert.deepEqual(out[0].image, img("/images/a.webp"), "another photo stays");
});

test("a word swap: body words only; headings, sub-headings, buttons and FAQ never change", () => {
  const out = applyTextSwaps(page, [{ key: "t1", from: "sell their buildings for more", text: "sell their buildings well" }]) as unknown as Record<string, any>[];
  assert.equal(out[1].text[0], "We help owners sell their buildings well.");
  assert.equal(out[1].text[1], "## A sub-heading stays the same words");
  assert.equal(out[1].button.label, "Talk with us today");
  assert.deepEqual(out[2], page[2], "FAQ (structured data) never changes");
  assert.equal(out[0].heading, page[0] && (page[0] as any).heading);
});

test("the Sanity document as the page reads it; bad entries are left out", () => {
  const s = swapsFromCms({ swaps: [{ _key: "a", from: "/images/b.webp", image: { _type: "altImage", asset: { _ref: "image-abc123-1200x900-jpg" }, alt: "" } }, { _key: "b", from: "/images/c.webp", image: null }],
    textSwaps: [{ _key: "t", from: "We help owners sell", text: "We help owners sell well" }, { _key: "u", from: "Call", text: "Phone" }] });
  assert.equal(s.photos.length, 1); assert.match(s.photos[0].image.src, /^https:\/\/cdn\.sanity\.io\/images\/.*abc123-1200x900\.jpg$/);
  assert.deepEqual(s.words.map((w) => w.key), ["t"], "a run under 3 words is never swapped");
  assert.deepEqual(swapsFromCms(null), NO_SWAPS);
});

test("the seed plan lists each built-in page's own site photos, once, in order", () => {
  assert.deepEqual(photosOn(page), ["/images/a.webp", "/images/b.webp"]);
  const home = fallbackPages.find((p) => p.path === "/");
  assert.ok(home && photosOn(home.sections).length > 0);
});
