import type { PageAdditionDoc } from "./page-addition.ts";

/*
 * Two test addresses for checking page additions (lib/page-addition.ts, TTR-4331) on a Vercel preview, with nothing saved
 * in Sanity. Each shows a real page of the site with a fixed addition applied:
 *   /ttr-addition-test/   the Maryland page with a full addition (new H1, a changed opening sentence, two added sections);
 *   /ttr-addition-empty/  the Maryland page with an addition that has nothing approved in it: it must look the same as the page.
 * Only on preview deployments (VERCEL_ENV "preview") or with TTR_ADDITION_TEST=1 for a local run. On the live site both
 * addresses are the usual 404; they are never in the sitemap and are noindex. The words are test words and say so.
 */

const BASE = "/locations/maryland/";

const span = (text: string, marks: string[] = []) => ({ _type: "span", text, marks });

/** The full test addition, in the shape TTR OS writes (ttr-portal lib/connectors/sanity.ts pageAdditionDoc). */
const FULL: PageAdditionDoc = {
  path: BASE,
  h1: "TTR Test Addition: Commercial Real Estate in Bethesda, Maryland",
  firstSentence: {
    from: "we deliver tailored commercial real estate services in Maryland",
    to: "we deliver tailored commercial real estate services in Bethesda and across Maryland",
  },
  sections: [
    {
      _key: "test1-0",
      heading: "TTR test section: offices and retail in Bethesda",
      body: [
        {
          _type: "block",
          style: "normal",
          markDefs: [{ _key: "l1", _type: "link", href: "/services/property-management/" }],
          children: [
            span("This is a test section from TTR OS. It shows how an approved section looks on this page, with "),
            span("bold words", ["strong"]),
            span(" and a link to "),
            span("property management", ["l1"]),
            span("."),
          ],
        },
      ],
      bullets: ["Office buildings near the Metro", "Retail along Wisconsin Avenue", "Medical office space"],
    },
    {
      _key: "test1-1",
      heading: "TTR test section: cards",
      body: [{ _type: "block", style: "normal", children: [span("A second test section, with cards shown as a list.")] }],
      cards: [
        { title: "Investment sales", text: "Buying and selling commercial property.", href: "/services/investment-sales-and-acquisition-services/" },
        { title: "Valuation", text: "What a property is worth today.", href: "/services/valuation-consultation/" },
      ],
    },
  ],
};

/** An addition with nothing approved in it: only its address. */
const EMPTY: PageAdditionDoc = { path: BASE, h1: "", leadSentence: "  ", firstSentence: { from: "", to: "" }, sections: [{ heading: "" }] };

const TESTS: Record<string, { base: string; add: PageAdditionDoc }> = {
  "/ttr-addition-test/": { base: BASE, add: FULL },
  "/ttr-addition-empty/": { base: BASE, add: EMPTY },
};

/** Are the test addresses on? Preview deployments only (or TTR_ADDITION_TEST=1 locally); never on the live site. */
export function additionTestsOn(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return env.VERCEL_ENV === "preview" || env.TTR_ADDITION_TEST === "1";
}

/** The test for this address (the page to show and the addition to apply), or null. */
export function additionTest(path: string, env: Record<string, string | undefined> = process.env): { base: string; add: PageAdditionDoc } | null {
  return additionTestsOn(env) ? (TESTS[path] ?? null) : null;
}
