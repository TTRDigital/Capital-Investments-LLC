import { test } from "node:test";
import assert from "node:assert/strict";
import { googleLoader } from "./google-loader.ts";

type El = { src?: string; async?: boolean; onload?: () => void; onerror?: () => void };
function run(code: string) {
  const added: El[] = [], timers: (() => void)[] = [];
  const win: Record<string, unknown> = {};
  const doc = { createElement: () => ({}) as El, head: { appendChild: (e: El) => added.push(e) } };
  new Function("window", "document", "setTimeout", code)(win, doc, (f: () => void) => timers.push(f));
  return { win, added, timers, srcs: () => added.map((e) => String(e.src).replace(/\?.*/, "")) };
}

test("the Google tag loads first; Tag Manager only once it is in, and only once", () => {
  const r = run(googleLoader("G-ABC123", "GTM-XYZ9"));
  assert.deepEqual(r.srcs(), ["https://www.googletagmanager.com/gtag/js"], "Tag Manager waits");
  const dl = r.win.dataLayer as unknown[];
  assert.equal(dl.length, 2, "js and config queued");
  r.added[0].onload!();
  assert.deepEqual(r.srcs(), ["https://www.googletagmanager.com/gtag/js", "https://www.googletagmanager.com/gtm.js"]);
  assert.match(String(r.added[1].src), /id=GTM-XYZ9$/);
  r.timers.forEach((f) => f());
  assert.equal(r.added.length, 2, "the fallback timer does not load Tag Manager twice");
  assert.equal(typeof r.win.gtag, "function");
});

test("Tag Manager still loads when the Google tag fails or is slow", () => {
  const a = run(googleLoader("G-ABC123", "GTM-XYZ9")); a.added[0].onerror!(); assert.equal(a.added.length, 2);
  const b = run(googleLoader("G-ABC123", "GTM-XYZ9")); b.timers.forEach((f) => f()); assert.equal(b.added.length, 2);
});

test("one ID alone, none, or a bad one", () => {
  assert.deepEqual(run(googleLoader(null, "GTM-XYZ9")).srcs(), ["https://www.googletagmanager.com/gtm.js"]);
  const ga = run(googleLoader("G-ABC123", null)); ga.added[0].onload!(); assert.equal(ga.added.length, 1);
  assert.equal(googleLoader(null, null), "");
  assert.equal(googleLoader("G-abc');alert(1)//", ""), "");
});
