import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAIMS } from "./safer-claims.ts";
import { mergePages } from "./cms.ts";
import { fallbackPages } from "./data/pages.ts";
import { pageDocs } from "./load-docs.ts";

const swap = (s: string, from: 0 | 1, to: 0 | 1) => CLAIMS.reduce((t, c) => t.replaceAll(c[from], () => c[to]), s);

test("with Sanity's old words, the site shows exactly what it shows with the new ones", () => {
  const now = JSON.stringify(pageDocs());
  const old = swap(now, 1, 0);
  for (const [was] of CLAIMS) assert.ok(old.includes(was), was);
  assert.deepEqual(mergePages(JSON.parse(old), fallbackPages), mergePages(JSON.parse(now), fallbackPages));
});

test("the built-in pages hold the new words and none of the old ones", () => {
  const text = JSON.stringify(fallbackPages);
  for (const [old, now] of CLAIMS) assert.ok(!text.includes(old) && text.includes(now), now);
});

test("other words are left alone, on a page that is only in Sanity too", () => {
  const words = "Lenders ask for an appraisal. Our short-term rental buildings do well. Florida has no state income tax.";
  const doc = { _type: "page", path: "/only-in-sanity/", title: "New", sections: [{ _type: "intro", _key: "a", heading: "New", text: [words, `First. ${CLAIMS[0][0]}`] }] };
  const page = mergePages([doc], fallbackPages).find((p) => p.path === "/only-in-sanity/");
  assert.deepEqual((page?.sections[0] as unknown as { text: string[] }).text, [words, `First. ${CLAIMS[0][1]}`]);
});
