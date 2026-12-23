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
    assert.match(after[at + 1], /never sell or share your mobile number or your text message consent with third parties or affiliates for marketing or promotional purposes\./);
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

const legalPage = (path: string, ...bodies: unknown[]) => [{ path, sections: bodies.map((body) => ({ _type: "legal", heading: "X", body })) }] as unknown as Page[];

test("the old claim that any form agrees to texts goes, however the paragraphs were joined or split", () => {
  const old = "By submitting any form on our website, you consent to receive SMS and email messages from us.";
  for (const pages of [
    legalPage(PRIVACY_PATH, [`Communications & SMS Consent\n${old}\nWe do not sell it.`]),
    legalPage(PRIVACY_PATH, ["Intro."], ["Communications & SMS Consent", old.replace("SMS and email", "text and email")]),
    legalPage(PRIVACY_PATH, ["Intro.", "**Text messages (SMS).** Our own words.", old]),
  ]) {
    const after = body(withTextingWords(pages), PRIVACY_PATH).join("\n");
    assert.doesNotMatch(after, /submitting any form[^\n]*(SMS|text)/);
    assert.equal(after.match(/\*\*Text messages/g)?.length, 1);
    if (/We do not sell it/.test(JSON.stringify(pages))) assert.match(after, /Communications & SMS Consent\n+We do not sell it\./);
  }
});

test("only the old claim goes: other sentences on its line stay, and so does wording that says the opposite", () => {
  const sell = "We do not sell, rent, or share your personal information.";
  const joined = body(withTextingWords(legalPage(PRIVACY_PATH, [`Communications & SMS Consent\nBy submitting any form on our website, you consent to receive SMS and email messages from **Us LLC**. ${sell}`])), PRIVACY_PATH);
  assert.equal(joined[0], `Communications & SMS Consent\n${sell}`);
  const own = "**Text messages.** Submitting any form does not sign you up for texts; tick the box to get them.";
  for (const p of [own, `Intro.\n${own}`, "## Text messages"]) assert.deepEqual(body(withTextingWords(legalPage(PRIVACY_PATH, [p])), PRIVACY_PATH), [p]);
});

test("a legal section with no text in Sanity still renders, with the words", () => {
  for (const b of [undefined, null, []]) {
    assert.deepEqual(body(withTextingWords(legalPage(PRIVACY_PATH, b)), PRIVACY_PATH), PRIVACY_WORDS);
    assert.deepEqual(body(withTextingWords(legalPage(TERMS_PATH, b)), TERMS_PATH), [TERMS_WORDS]);
  }
});

test("a page whose words were rearranged still gets the section, at the end", () => {
  const pages = [{ path: TERMS_PATH, sections: [{ _type: "legal", heading: "Terms", body: ["Hello."] }] }] as unknown as Page[];
  assert.deepEqual(body(withTextingWords(pages), TERMS_PATH), ["Hello.", TERMS_WORDS]);
});

test("the call box no longer asks for texts; a box edited in Sanity that never mentions texts is kept", () => {
  assert.match(fallbackSettings.consentText, /SMS\/text/);
  assert.equal(withCallConsent(fallbackSettings).consentText, CALL_CONSENT);
  assert.doesNotMatch(CALL_CONSENT, /SMS|text|STOP/);
  for (const t of ["Call me and send me texts.", "Calls and texting are fine."]) assert.equal(withCallConsent({ ...fallbackSettings, consentText: t }).consentText, CALL_CONSENT);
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
