/**
 * The form endpoint (app/api/lead): a sender is thanked only when the lead was delivered. fetch is replaced, so
 * nothing leaves this machine. Run: npm test
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";

// "@/" imports, and next/server's after(), which only works inside a running Next.js server.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "next/server") return { url: "data:text/javascript,export const after = (fn) => void fn();", shortCircuit: true };
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, ctx);
  },
});
const { POST } = await import("../app/api/lead/route.ts");

const PERSON = { form: "contact", full_name: "Pat Example", email: "pat@example.com", phone: "571-555-0100", comment: "Is the office for rent?", consent: true, website_url: "", elapsed_ms: 9000, page_url: "https://www.capitalinvestmentllc.com/contact-us/" };
const SENT = { status: 200, body: { ok: true, delivered: true } };
const real = { fetch: globalThis.fetch, warn: console.warn, error: console.error };
let leads: URLSearchParams[] = [];
let refusals: string[] = [];
let logs = "";
let ttrOsStatus = 204;
let visitor = 0;

beforeEach(() => {
  leads = [];
  refusals = [];
  logs = "";
  ttrOsStatus = 204;
  visitor++;
  for (const k of ["TTR_OS_URL", "RECAPTCHA_SECRET_KEY", "NEXT_PUBLIC_RECAPTCHA_SITE_KEY"]) delete process.env[k];
  console.warn = console.error = (...a: unknown[]) => void (logs += a.map(String).join(" "));
  globalThis.fetch = (async (url: unknown, init: RequestInit) => {
    if (String(url).endsWith("/api/site/refused")) refusals.push(JSON.parse(String(init.body)).reason);
    else leads.push(new URLSearchParams(String(init.body)));
    return new Response(null, { status: ttrOsStatus });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = real.fetch;
  console.warn = real.warn;
  console.error = real.error;
});

async function send(extra: Record<string, unknown> = {}) {
  const headers = { "content-type": "application/json", host: "www.capitalinvestmentllc.com", origin: "https://www.capitalinvestmentllc.com", "x-real-ip": `203.0.113.${visitor}` };
  const res = await POST(new Request("https://www.capitalinvestmentllc.com/api/lead/", { method: "POST", headers, body: JSON.stringify({ ...PERSON, ...extra }) }));
  return { status: res.status, body: (await res.json()) as { ok: boolean; delivered?: boolean } };
}

test("an ordinary message is delivered and thanked", async () => {
  assert.deepEqual(await send(), SENT);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].get("f_message"), "Is the office for rent?");
  assert.deepEqual(refusals, []);
});

test("a message sent too fast is not thanked, and pressing Send again delivers it once", async () => {
  const first = await send({ elapsed_ms: 1400 });
  assert.equal(first.status, 400);
  assert.equal(first.body.ok, false);
  assert.equal(leads.length, 0);
  assert.deepEqual(refusals, ["too_fast"]); // still counted in TTR OS
  assert.deepEqual(await send({ elapsed_ms: 4000 }), SENT);
  assert.equal(leads.length, 1);
});

test("nothing that the spam guard stops is delivered or thanked, and the log names nobody", async () => {
  for (const extra of [{ website_url: "https://example.com" }, { elapsed_ms: undefined }, { elapsed_ms: -5 }]) {
    const r = await send(extra);
    assert.equal(r.status, 400);
    assert.equal(r.body.ok, false);
  }
  assert.equal(leads.length, 0);
  assert.deepEqual(refusals, ["honeypot", "no_timing", "too_fast"]);
  assert.doesNotMatch(logs, /Pat|555|office/);
});

test("a message TTR OS refuses is not thanked", async () => {
  ttrOsStatus = 400;
  const r = await send();
  assert.equal(r.status, 502);
  assert.equal(r.body.ok, false);
});

test("reCAPTCHA gave no answer: delivered and thanked, marked, with no yes to calls or texts", async () => {
  process.env.RECAPTCHA_SECRET_KEY = "test-secret";
  process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = "test-site";
  // The second one has a token, but Google can't be reached.
  const ttrOs = globalThis.fetch;
  globalThis.fetch = ((url, init) => (String(url).includes("google") ? Promise.reject(new Error("offline")) : ttrOs(url, init))) as typeof fetch;
  for (const [recaptcha_token, why] of [["", "recaptcha-blocked"], ["token", "recaptcha-unreachable"]]) {
    assert.deepEqual(await send({ recaptcha_token, consent_text: "I agree to calls and texts.", sms_consent: true }), SENT);
    const lead = leads.at(-1)!;
    assert.equal(lead.get("f_form"), "Possible spam: contact");
    assert.equal(lead.get("f_spam_check"), `Possible spam: ${why}. The robot check could not run, so no yes to calls or texts was recorded`);
    assert.deepEqual([lead.get("f_name"), lead.get("f_phone"), lead.get("f_message")], [PERSON.full_name, PERSON.phone, PERSON.comment]);
    assert.deepEqual([...lead].filter(([k]) => k.includes("consent")), [["f_sms_consent", "no"]]);
  }
  assert.deepEqual(refusals, []);

  // A send without the field is not from the form.
  assert.equal((await send()).status, 400);
  assert.equal(leads.length, 2);
  assert.deepEqual(refusals, ["recaptcha"]);
});

test("without reCAPTCHA the lead is as before, yes included", async () => {
  assert.deepEqual(await send({ recaptcha_token: "", consent_text: "I agree to calls and texts." }), SENT);
  const [lead] = leads;
  assert.deepEqual([lead.get("f_form"), lead.get("f_spam_check")], ["contact", "ok"]);
  assert.ok([...lead].some(([k, v]) => k.includes("consent") && v === "yes"));
});
