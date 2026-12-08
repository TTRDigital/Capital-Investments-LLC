import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { deliverLead, deliverLeadWithFile, isTestLead, resumeNotSent, siteKey, ttrOsBody, SITE_ORIGIN, type Lead } from "./lead-deliver.ts";
import { RESUME_ACCEPT, RESUME_SERVER_PROBLEM, resumeProblem, resumeTooBigToSend } from "./lead-options.ts";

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

const RESUME = { name: "Pat-Example-CV.pdf", type: "application/pdf", bytes: new Blob([new Uint8Array([37, 80, 68, 70, 45])]) };
const CAREERS: Lead = { ...LEAD, form: "careers", fields: { name: "Pat Q Example", email: "pat@example.com", phone: "(202) 555-0147", position: "Associate", consent: "yes" } };

test("a careers resume goes FIRST and alone to /api/site/form/file, with every field and the file under f_resume_file", async () => {
  await quiet(async () => {
    const { calls, fn } = mockFetch([200]);
    assert.equal(await deliverLeadWithFile(CAREERS, RESUME, { TTR_SITE_KEY: "site-key-1" }, fn), true);
    assert.equal(calls.length, 1, "no second, plain post");
    assert.equal(calls[0].url, "https://portal.ttrdigitalmarketing.com/api/site/form/file");
    const h = calls[0].init.headers as Record<string, string>;
    assert.equal(h["user-agent"], LEAD.userAgent);
    assert.equal(h.origin, SITE_ORIGIN);
    assert.equal(h["content-type"], undefined, "fetch sets the multipart boundary itself");
    const fd = calls[0].init.body as FormData;
    assert.ok(fd instanceof FormData);
    const text = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));
    assert.deepEqual(text, { k: "site-key-1", p: "/contact-us/", r: "https://www.google.com/", u: LEAD.landingPage, f_form: "careers", f_name: "Pat Q Example", f_email: "pat@example.com", f_phone: "(202) 555-0147", f_position: "Associate", f_consent: "yes" });
    const file = fd.get("f_resume_file") as File;
    assert.equal(file.name, "Pat-Example-CV.pdf");
    assert.equal(file.type, "application/pdf");
    assert.equal(file.size, 5);
    assert.equal(fd.getAll("f_resume_file").length, 1);
  });
});

test("when the file arrives, no 'not delivered' text goes anywhere (TTR OS emails every field)", async () => {
  await quiet(async () => {
    const stale = { ...CAREERS, fields: { ...CAREERS.fields, resume_file: "Pat-Example-CV.pdf (not delivered: ask the person to email it)" } };
    const { calls, fn } = mockFetch([200]);
    assert.equal(await deliverLeadWithFile(stale, RESUME, {}, fn), true);
    assert.equal(calls.length, 1);
    const fd = calls[0].init.body as FormData;
    const all = fd.getAll("f_resume_file");
    assert.equal(all.length, 1);
    assert.ok(all[0] instanceof File, "f_resume_file is the file itself, never text");
    for (const [, v] of fd.entries()) if (typeof v === "string") assert.doesNotMatch(v, /not delivered|did not reach|email it/i);
  });
  const route = readFileSync(join(ROOT, "app/api/lead/route.ts"), "utf8");
  assert.doesNotMatch(route, /not delivered/, "the old placeholder is gone");
  assert.match(route, /if \(hasResume && !resumeFile\) fields\.resume_file = resumeNotSent\(resumeName\);/, "the route adds the note only when the file is not being sent");
});

test("if the file post fails, the lead still goes the plain way, saying the file did not arrive", async () => {
  await quiet(async (logged) => {
    const { calls, fn } = mockFetch([404, 200]);
    assert.equal(await deliverLeadWithFile(CAREERS, RESUME, {}, fn), true);
    assert.deepEqual(calls.map((c) => c.url), ["https://portal.ttrdigitalmarketing.com/api/site/form/file", "https://portal.ttrdigitalmarketing.com/api/site/form"]);
    const body = new URLSearchParams(String(calls[1].init.body));
    assert.match(body.get("f_resume_file") ?? "", /^Pat-Example-CV\.pdf \(the file did not reach TTR OS/);
    assert.match(logged.join("\n"), /resume file post failed/);
  });
});

test("resume files: today's visible words, 5 MB visible limit, the file sent only up to 4 MB", () => {
  for (const n of ["a.pdf", "a.DOC", "a.docx", "a.rtf", "a.txt", "a.jpg", "a.jpeg", "a.png"]) assert.equal(resumeProblem(n, 1000), undefined, n);
  assert.equal(resumeProblem("a.exe", 1000), "Please attach a PDF or Word document.");
  assert.equal(resumeProblem("a.pdf", 5 * 1024 * 1024 + 1), "Please attach a file under 5 MB.");
  assert.equal(resumeProblem("a.pdf", 5 * 1024 * 1024), undefined, "4 to 5 MB is not refused");
  assert.equal(resumeProblem("a.pdf", 4 * 1024 * 1024 + 1), undefined);
  assert.equal(RESUME_SERVER_PROBLEM, "Please attach a PDF or Word document under 5 MB.");
  assert.equal(resumeTooBigToSend(4 * 1024 * 1024), false);
  assert.equal(resumeTooBigToSend(4 * 1024 * 1024 + 1), true);
  assert.equal(resumeNotSent("Pat-CV.pdf"), "Pat-CV.pdf (the file did not reach TTR OS: ask the person to email it)");
  assert.equal(RESUME_ACCEPT, ".pdf,.doc,.docx,.rtf,.txt,.jpg,.jpeg,.png");
});

test("a 4 to 5 MB resume: the lead lands without the file, saying so, and no new words are shown", async () => {
  await quiet(async () => {
    const { calls, fn } = mockFetch([200]);
    const lead = { ...CAREERS, fields: { ...CAREERS.fields, resume_file: resumeNotSent("Pat-Example-CV.pdf") } };
    assert.equal(await deliverLead(lead, {}, fn), true);
    assert.equal(calls[0].url, "https://portal.ttrdigitalmarketing.com/api/site/form");
    assert.equal(new URLSearchParams(String(calls[0].init.body)).get("f_resume_file"), "Pat-Example-CV.pdf (the file did not reach TTR OS: ask the person to email it)");
  });
  const form = readFileSync(join(ROOT, "components/forms/LeadForm.tsx"), "utf8");
  assert.match(form, /if \(resumeTooBigToSend\(file\.size\)\) body\.set\("resume_skipped", file\.name\);\s*else body\.set\("resume", file\);/);
  const route = readFileSync(join(ROOT, "app/api/lead/route.ts"), "utf8");
  assert.match(route, /resumeTooBigToSend\(resumeFile\.size\)\) resumeFile = null/);
  assert.match(route, /fd\.get\("resume_skipped"\)/);
  for (const src of [form, route, readFileSync(join(ROOT, "lib/lead-options.ts"), "utf8")]) assert.doesNotMatch(src, /4 MB"|RTF, TXT, JPG/, "no new visible wording");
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
