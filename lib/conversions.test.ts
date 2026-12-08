import { test } from "node:test";
import assert from "node:assert/strict";
import { CONTACT_TAP_SCRIPT, leadDelivered, sendLead } from "./conversions.ts";

test("generate_lead only for a delivered form", () => {
  assert.equal(leadDelivered({ ok: true, delivered: true }), true);
  assert.equal(leadDelivered({ ok: true }), false); // spam trap's quiet answer
  assert.equal(leadDelivered({ ok: false }), false);
  assert.equal(leadDelivered(null), false);
  assert.equal(leadDelivered("delivered"), false);
});

test("sendLead sends once: gtag when present, else one dataLayer event", () => {
  const calls: unknown[][] = [];
  const w1 = { gtag: (...a: unknown[]) => calls.push(a), dataLayer: [] as unknown[] };
  sendLead({ form: "contact" }, w1);
  assert.deepEqual(calls, [["event", "generate_lead", { form: "contact" }]]);
  assert.equal(w1.dataLayer.length, 0);
  const w2: { dataLayer?: unknown[] } = {};
  sendLead({ form: "contact" }, w2);
  assert.deepEqual(w2.dataLayer, [{ event: "generate_lead", form: "contact" }]);
});

function runTaps(hrefs: string[], withGtag: boolean) {
  let handler: ((e: unknown) => void) | null = null;
  const sent: unknown[] = [];
  const win: Record<string, unknown> = withGtag ? { gtag: (...a: unknown[]) => sent.push(a) } : {};
  const doc = { addEventListener: (_: string, h: (e: unknown) => void) => { handler = h; } };
  new Function("window", "document", "location", CONTACT_TAP_SCRIPT)(win, doc, { pathname: "/contact-us/" });
  for (const href of hrefs) {
    const a = { getAttribute: () => href };
    handler!({ target: { closest: (sel: string) => (sel.includes(href.split(":")[0] + ":") ? a : null) } });
  }
  return withGtag ? sent : (win.dataLayer as unknown[]);
}

test("phone and email taps: one event each per page view, no personal data", () => {
  const sent = runTaps(["tel:+15715408688", "tel:+15715408688", "mailto:reza@example.com", "mailto:x@example.com"], true);
  assert.deepEqual(sent, [
    ["event", "phone_call_click", { page_path: "/contact-us/" }],
    ["event", "email_click", { page_path: "/contact-us/" }],
  ]);
  assert.ok(!JSON.stringify(sent).includes("5715408688") && !JSON.stringify(sent).includes("@"));
});

test("taps fall back to Tag Manager dataLayer events without gtag", () => {
  assert.deepEqual(runTaps(["tel:+1", "mailto:a@b.c"], false), [
    { event: "phone_call_click", page_path: "/contact-us/" },
    { event: "email_click", page_path: "/contact-us/" },
  ]);
});
