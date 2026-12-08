import { test } from "node:test";
import assert from "node:assert/strict";
import { pathOf, refusedPayload, refusedReason, sendRefused, REFUSED_URL } from "./refused-report.ts";

test("the payload holds only k, site, path and reason", () => {
  const p = refusedPayload("key123", "www.capitalinvestmentllc.com", "/contact-us/", "too-fast");
  assert.deepEqual(Object.keys(p).sort(), ["k", "path", "reason", "site"]);
  assert.deepEqual(p, { k: "key123", site: "www.capitalinvestmentllc.com", path: "/contact-us/", reason: "too_fast" });
});

test("spam guard reasons map onto the portal's list", () => {
  assert.equal(refusedReason("hidden-field"), "honeypot");
  assert.equal(refusedReason("no-timing"), "no_timing");
  assert.equal(refusedReason("too-fast"), "too_fast");
  assert.equal(refusedReason("rate-limit"), "rate_limit");
  assert.equal(refusedReason("recaptcha-missing"), "recaptcha");
  assert.equal(refusedReason("recaptcha-score"), "recaptcha");
  assert.equal(refusedReason("something-new"), "other");
});

test("the path never carries a query, a fragment or a host", () => {
  assert.equal(pathOf("https://www.capitalinvestmentllc.com/contact-us/?email=a@b.com#x", "/api/lead/"), "/contact-us/");
  assert.equal(pathOf("not a url", "/api/lead/"), "/api/lead/");
  assert.equal(pathOf(undefined, "/api/lead/"), "/api/lead/");
});

test("sending posts the four keys as JSON and never throws", async () => {
  let seen: { url: string; body: string } | null = null;
  const ok = (async (url: string, init: RequestInit) => {
    seen = { url, body: String(init.body) };
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;
  await sendRefused(refusedPayload("k", "s", "/p/", "no-timing"), ok);
  assert.equal(seen!.url, REFUSED_URL);
  assert.deepEqual(Object.keys(JSON.parse(seen!.body)).sort(), ["k", "path", "reason", "site"]);
  const fails = (async () => {
    throw new Error("down");
  }) as unknown as typeof fetch;
  await sendRefused(refusedPayload("k", "s", "/p/", "too-fast"), fails);
});
