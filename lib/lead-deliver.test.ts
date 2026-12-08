import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { deliverLead, isTestLead, siteKey, ttrOsBody, SITE_ORIGIN, type Lead } from "./lead-deliver.ts";

/*
 * TTR-3952: Capital's website leads go to TTR OS's CRM, never to GoHighLevel or any webhook.
 */

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SELF = relative(ROOT, fileURLToPath(import.meta.url));

const LEAD: Lead = {
  form: "contact",
  fields: { name: "Pat Q Example", first_name: "", last_name: "", email: "pat@example.com", phone: "(202) 555-0147", message: "Looking for 3,000 sq ft of office space", consent: "yes", utm_source: "google", gclid: "abc123", test: "" },
  pageUrl: "https://www.capitalinvestmentllc.com/contact-us/?ref=x",
  referrer: "https://www.google.com/",
  landingPage: "https://www.capitalinvestmentllc.com/?utm_source=google&gclid=abc123",
  userAgent: "Mozilla/5.0 (Macintosh) Safari/605.1",
  ip: "203.0.113.7",
};

type Call = { url: string; init: RequestInit };
function mockFetch(statuses: number[]) {
  const calls: Call[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    const status = statuses[Math.min(calls.length - 1, statuses.length - 1)];
    if (status === 0) throw new Error("network down");
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  return { calls, fn };
}
async function quiet<T>(fn: (logged: string[]) => Promise<T>): Promise<T> {
  const logged: string[] = [];
  const real = console.error;
  console.error = (...a: unknown[]) => void logged.push(a.map(String).join(" "));
  try {
    return await fn(logged);
  } finally {
    console.error = real;
  }
}

test("the lead reaches TTR OS /api/site/form with every field, the visitor's user agent and the site's Origin", async () => {
  const { calls, fn } = mockFetch([200]);
  assert.equal(await deliverLead(LEAD, { TTR_SITE_KEY: "site-key-1" }, fn), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://portal.ttrdigitalmarketing.com/api/site/form");
  assert.equal(calls[0].init.method, "POST");
  const h = calls[0].init.headers as Record<string, string>;
  assert.equal(h["content-type"], "application/x-www-form-urlencoded");
  assert.equal(h["user-agent"], LEAD.userAgent);
  assert.equal(h["x-forwarded-for"], LEAD.ip);
  assert.equal(h.origin, SITE_ORIGIN);
  const body = Object.fromEntries(new URLSearchParams(String(calls[0].init.body)));
  assert.deepEqual(body, {
    k: "site-key-1",
    p: "/contact-us/",
    r: "https://www.google.com/",
    u: "https://www.capitalinvestmentllc.com/?utm_source=google&gclid=abc123",
    f_form: "contact",
    f_name: "Pat Q Example",
    f_email: "pat@example.com",
    f_phone: "(202) 555-0147",
    f_message: "Looking for 3,000 sq ft of office space",
    f_consent: "yes",
    f_utm_source: "google",
    f_gclid: "abc123",
  });
});

test("the site key comes from TTR_SITE_KEY, then NEXT_PUBLIC_TTR_SITE_KEY, then Capital's public key", () => {
  assert.equal(siteKey({ TTR_SITE_KEY: " a ", NEXT_PUBLIC_TTR_SITE_KEY: "b" }), "a");
  assert.equal(siteKey({ NEXT_PUBLIC_TTR_SITE_KEY: '"b"' }), "b");
  assert.equal(siteKey({}), "rpHDHW5PBWuKNAXadcNPiQ");
});

test("a TTR TEST lead (by name or test=1) is sent with f_test=1", () => {
  assert.equal(isTestLead({ name: "TTR TEST Kia" }), true);
  assert.equal(isTestLead({ name: "ttr test" }), true);
  assert.equal(isTestLead({ name: "Pat", test: "1" }), true);
  assert.equal(isTestLead({ name: "Pat" }), false);
  assert.equal(ttrOsBody({ ...LEAD, fields: { name: "TTR TEST Kia" } }, "k").get("f_test"), "1");
  assert.equal(ttrOsBody(LEAD, "k").get("f_test"), null);
});

test("TTR OS down: one retry, then false, and the lead's contact details are logged for entry by hand", async () => {
  await quiet(async (logged) => {
    const { calls, fn } = mockFetch([503, 503]);
    assert.equal(await deliverLead(LEAD, {}, fn), false);
    assert.equal(calls.length, 2);
    const log = logged.join("\n");
    assert.match(log, /NOT delivered to TTR OS/);
    assert.match(log, /pat@example\.com/);
    assert.match(log, /\(202\) 555-0147/);
  });
  await quiet(async () => {
    const { calls, fn } = mockFetch([0, 200]);
    assert.equal(await deliverLead(LEAD, {}, fn), true, "a network error is retried once");
    assert.equal(calls.length, 2);
  });
  await quiet(async () => {
    const { calls, fn } = mockFetch([400]);
    assert.equal(await deliverLead(LEAD, {}, fn), false);
    assert.equal(calls.length, 1, "a 4xx is not retried");
  });
});

/** Webhook addresses: a lead must never go to one, and the address must never be committed. */
const WEBHOOKS: [string, RegExp][] = [
  ["GoHighLevel webhook host", /hooks\.leadconnectorhq\.com/i],
  ["GoHighLevel inbound webhook", /leadconnectorhq\.com\/hooks\//i],
  ["GoHighLevel inbound webhook (old domain)", /(msgsndr|gohighlevel|highlevel)\.com\/hooks\//i],
  ["GoHighLevel webhook trigger path", /\/webhook-trigger\//i],
  ["GoHighLevel webhook setting", /GHL_WEBHOOK_URL/],
  ["Zapier webhook", /hooks\.zapier\.com/i],
  ["Make webhook", /hook\.[a-z0-9]+\.make\.com/i],
  ["Slack webhook", /hooks\.slack\.com\/(services|workflows)\//i],
];

test("no GoHighLevel or other webhook address or setting appears anywhere in the repository", () => {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 }).split("\0").filter(Boolean);
  assert.ok(files.length > 100, `only ${files.length} files found`);
  const found: string[] = [];
  for (const file of files) {
    if (file === SELF) continue;
    let text: string;
    try {
      if (!statSync(join(ROOT, file)).isFile()) continue;
      text = readFileSync(join(ROOT, file), "latin1");
    } catch {
      continue;
    }
    for (const [what, re] of WEBHOOKS) {
      const m = re.exec(text);
      if (m) found.push(`${file}:${text.slice(0, m.index).split("\n").length} (${what})`);
    }
  }
  assert.deepEqual(found, [], `Leads go to TTR OS only.\n${found.join("\n")}`);
});
