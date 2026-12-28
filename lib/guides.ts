import { isContentPage, toBlocks } from "./content-page.ts";
import { plain } from "./plain.ts";
import type { ArticleSection, HeroSection, Img, Page } from "./types.ts";

/*
 * The guides on the blog page (/blog/). TTR OS saves its guides as pages at the top level (/how-to-…/), beside its
 * town and service pages (/tenant-representation-bethesda/). Nothing in Sanity tells the two apart, the address does.
 */

/** "/how-…/", "/what-…/" and the like, or an address that ends in "-guide", "-process", "-trends" or "-checklist". */
const GUIDE_PATH = /^\/(?:(?:how|what|why|when|which)-[^/]+|[^/]+-(?:guide|process|trends|checklist))\/$/;

/** The first ten in reading order: people about to buy, sell or lease first, background reading last. */
const FIRST_TEN = [
  "/how-buy-commercial-investment-property/",
  "/how-to-sell-a-commercial-investment-property/",
  "/tenant-representation-guide/",
  "/how-invest-commercial-real-estate/",
  "/commercial-real-estate-acquisition-process/",
  "/dc-commercial-real-estate-market-trends/",
  "/how-much-commercial-property-appraisal-cost/",
  "/commercial-investment-guide/",
  "/what-investment-sales-commercial-real-estate/",
  "/what-is-a-capital-investment-in-commercial-real-estate/",
];

export type Guide = { path: string; title: string; excerpt?: string; image?: Img };

/** The guides among the site's pages: any later guide first, newest first (`newestFirst`: page addresses), then the first ten. */
export function guidesOf(pages: Page[], builtInPaths: ReadonlySet<string>, newestFirst: string[] = []): Guide[] {
  return pages
    .filter((p) => GUIDE_PATH.test(p.path) && !p.seo.noIndex && isContentPage(p, builtInPaths))
    .sort((a, b) => FIRST_TEN.indexOf(a.path) - FIRST_TEN.indexOf(b.path) || newestFirst.indexOf(a.path) - newestFirst.indexOf(b.path))
    .map((p) => {
      const hero = p.sections.find((s): s is HeroSection => s._type === "hero");
      return { path: p.path, title: plain(hero?.heading || p.title), excerpt: opening(p), image: hero?.image };
    });
}

/** TTR OS adds these to a guide's text. */
const AUTHOR_LINE = /^(written by |by the capital investment team)/i;

/** The guide's first paragraph of text, passing over subheadings, lists and author lines. */
function opening(page: Page): string | undefined {
  const paras = toBlocks(page.sections.filter((s): s is ArticleSection => s._type === "article")).flatMap((b) => b.body);
  return paras.map((p) => plain(p).trim()).find((p) => p && !/^(## |- |\d+\.\s)/.test(p) && !AUTHOR_LINE.test(p));
}
