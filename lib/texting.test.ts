import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fallbackPages } from "./data/pages.ts";
import { fallbackSettings } from "./data/site.ts";
import { mergePages } from "./cms.ts";
import { pageDocs, renderedPages } from "./load-docs.ts";
import { CALL_CONSENT, PRIVACY_PATH, PRIVACY_WORDS, SMS_CONSENT, smsConsentFields, TERMS_PATH, TERMS_UPDATED, TERMS_WORDS, withCallConsent, withTextingWords } from "./texting.ts";
import type { Page } from "./types.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const body = (pages: Page[], path: string): string[] => pages.find((p) => p.path === path)!.sections.flatMap((s) => (s._type === "legal" ? s.body : []));
/** What Sanity holds today: the pages with the old wording. */
const fromSanity = () => mergePages(JSON.parse(JSON.stringify(pageDocs(fallbackPages))), fallbackPages);

for (const [name, pages] of [["built-in pages", () => fallbackPages], ["the same pages read from Sanity", fromSanity]] as const) {
  test(`${name}: the privacy policy says texts need the box, and no longer that any form agrees to texts`, () => {
    assert.match(body(pages(), PRIVACY_PATH).join("\n"), /consent to receive SMS and email/, "the old wording is there to replace");
    const after = body(withTextingWords(pages()), PRIVACY_PATH);
    assert.doesNotMatch(after.join("\n"), /consent to receive SMS|replying \*\*STOP\*\*/);
    const at = after.indexOf(PRIVACY_WORDS[0]);
    assert.match(after[at - 1], /Communications & SMS Consent$/);
    assert.deepEqual(after.slice(at, at + 3), PRIVACY_WORDS);
    assert.match(after[at + 3], /^We do not sell, rent, or share/);
    assert.equal(after.length, body(pages(), PRIVACY_PATH).length + 1);
  });

  test(`${name}: the terms get one texting paragraph after Privacy, and a new date`, () => {
    const before = body(pages(), TERMS_PATH);
    const after = body(withTextingWords(pages()), TERMS_PATH);
    const at = after.indexOf(TERMS_WORDS);
    assert.match(after[at + 1], /Changes to Terms/);
    assert.equal(after[0], `**Effective Date:** ${TERMS_UPDATED}`);
    assert.deepEqual(after.filter((p) => p !== TERMS_WORDS).slice(1), before.slice(1));
  });
}

test("no other page changes, and a page that already has the words is left alone", () => {
  const once = withTextingWords(fallbackPages);
  once.forEach((p, i) => {
    if (p.path !== PRIVACY_PATH && p.path !== TERMS_PATH) assert.equal(p, fallbackPages[i]);
  });
  assert.deepEqual(withTextingWords(once), once);
  assert.deepEqual(renderedPages(once), renderedPages());
});

test("a page whose words were rearranged still gets the section, at the end", () => {
  const pages = [{ path: TERMS_PATH, sections: [{ _type: "legal", heading: "Terms", body: ["Hello."] }] }] as unknown as Page[];
  assert.deepEqual(body(withTextingWords(pages), TERMS_PATH), ["Hello.", TERMS_WORDS]);
});

test("the call box no longer asks for texts; a box edited in Sanity that never mentions texts is kept", () => {
  assert.match(fallbackSettings.consentText, /SMS\/text/);
  assert.equal(withCallConsent(fallbackSettings).consentText, CALL_CONSENT);
  assert.doesNotMatch(CALL_CONSENT, /SMS|text|STOP/);
  const own = { ...fallbackSettings, consentText: "Please call me." };
  assert.equal(withCallConsent(own), own);
});

test("a lead says yes to texts only when that box was ticked, with the words agreed to", () => {
  for (const form of ["contact", "consultation"]) {
    const yes = smsConsentFields(form, true);
    assert.equal(yes.sms_consent, "yes");
    assert.ok(yes.sms_consent_text.startsWith(SMS_CONSENT));
    for (const v of [false, undefined, "yes", 1, "on"]) assert.deepEqual(smsConsentFields(form, v), { sms_consent: "no", sms_consent_text: "" });
  }
  assert.deepEqual(smsConsentFields("careers", true), { sms_consent: "no", sms_consent_text: "" }, "the careers form shows no such box");
});

test("the text box starts empty and is not needed to send; the lead keeps calls and texts apart", () => {
  const form = readFileSync(join(ROOT, "components/forms/LeadForm.tsx"), "utf8");
  assert.match(form, /\[smsConsent, setSmsConsent\] = useState\(false\)/);
  assert.doesNotMatch(form, /!smsConsent|next\.sms/);
  const route = readFileSync(join(ROOT, "app/api/lead/route.ts"), "utf8");
  assert.doesNotMatch(route, /errors\.sms/);
  assert.doesNotMatch(route, /^\s*consent: "yes"/m);
  assert.match(route, /call_consent: "yes"/);
});
