import type { ArticleSection, CtaSection, FaqSection, HeroSection, Item, Page, Section, SplitStackSection, StatsSection } from "./types.ts";

/*
 * TTR OS content pages (TTR-3312).
 *
 * TTR OS writes new pages into Sanity as plain text: a title band (hero, often with no photo) and text
 * sections (article, sometimes FAQ). Rendered one by one they read as "just content on the page". This file
 * decides which pages are those, and gathers what the designed template (components/sections/ContentPage.tsx)
 * needs from the site's own pages: the hero photo, the trust points and the service list. No new words.
 */

/** Section types a TTR OS page is made of. A page with any other section was designed by hand. */
const TEXT_ONLY = new Set<Section["_type"]>(["hero", "article", "faq", "cta"]);

/**
 * A page TTR OS wrote: not one of the site's built-in pages, and made only of text sections.
 * Built-in pages and anything designed in /cms keep rendering exactly as before.
 */
export function isContentPage(page: Page, builtInPaths: ReadonlySet<string>): boolean {
  if (page.path === "/" || builtInPaths.has(page.path)) return false;
  const types = page.sections.map((s) => s._type);
  return types.includes("article") && types.every((t) => TEXT_ONLY.has(t));
}

/**
 * Marks a page as rendered by the TTR OS template (TTR-3659), for TTR OS's design gate. It sits on the template's
 * outermost wrapper, not on <body>: <body> lives in the root layout, which cannot tell which page it wraps without
 * making every page dynamic. Only ContentPage.tsx uses it (tested), so the site's own pages never carry it.
 */
export const DESIGN_ATTR = { "data-ttr-design": "capital-v2" } as const;

/** One text block of the page: a heading (may be empty) and its paragraphs. */
export type Block = { heading: string; body: string[] };

/**
 * The page's article sections as blocks. When the whole text sits in one article with "## " sub-headings,
 * it is cut at those headings so each part becomes its own section block. Text is never changed or dropped.
 */
export function toBlocks(articles: ArticleSection[]): Block[] {
  const blocks: Block[] = articles.map((a) => ({ heading: a.heading ?? "", body: a.body ?? [] })).filter((b) => b.heading || b.body.length);
  if (blocks.length !== 1 || !blocks[0].body.some(isSubheading)) return blocks;
  const out: Block[] = [{ heading: blocks[0].heading, body: [] }];
  for (const p of blocks[0].body) {
    if (isSubheading(p)) out.push({ heading: p.trim().slice(3), body: [] });
    else out[out.length - 1].body.push(p);
  }
  return out.filter((b) => b.heading || b.body.length);
}

const isSubheading = (p: string) => p.trim().startsWith("## ");

/** Words in a path or title that point to one of the five service pages, checked in this order. */
const SERVICE_WORDS: { path: string; words: RegExp }[] = [
  { path: "/services/valuation-consultation/", words: /valuation|apprais|consult/ },
  { path: "/services/landlord-and-tenant-representation/", words: /tenant|landlord|leas/ },
  { path: "/services/property-management/", words: /property[- ]management|manag/ },
  { path: "/services/development-services-and-project-management/", words: /develop|project/ },
  { path: "/services/investment-sales-and-acquisition-services/", words: /sale|sell|acqui|invest|buy/ },
];

/** The service page closest to this page's subject, or the services hub when nothing matches. */
export function relatedServicePath(page: Pick<Page, "path" | "title">, firstLinks: string[] = []): string {
  const linked = firstLinks.find((href) => SERVICE_WORDS.some((s) => s.path === href));
  if (linked) return linked;
  const text = `${page.path} ${page.title}`.toLowerCase();
  return SERVICE_WORDS.find((s) => s.words.test(text))?.path ?? "/services/";
}

/** Internal links in the text, in reading order ([label](/path/)). */
export function linksIn(paras: string[]): string[] {
  const out: string[] = [];
  for (const p of paras) for (const m of p.matchAll(/\]\((\/[^)\s]*)\)/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

/** What the template borrows from the site's own pages. */
export type ContentPageParts = {
  hero: HeroSection;
  blocks: Block[];
  faqs: FaqSection[];
  ctas: CtaSection[];
  /** The home page's service cards, the matching service first. */
  services: Item[];
  servicesHeading: string;
  /** The home page's "Capital Investment LLC" comparison points, shown as a trust row. */
  trust: string[];
  /** The home page's dark "Track Record" band with the team photo. */
  stats?: StatsSection;
};

/**
 * A heading in the site's style: the last word in the copper accent, as in "Our *Services*". Only colors a word
 * that is already there; a heading that already marks its own accent is left as it is.
 */
export function accentLast(heading: string): string {
  const h = heading.trim();
  if (!h || h.includes("*")) return h;
  const m = h.match(/^(.*\s)?(\S+)$/);
  return m ? `${m[1] ?? ""}*${m[2]}*` : h;
}

export function contentPageParts(page: Page, pages: Page[]): ContentPageParts {
  const hero = page.sections.find((s): s is HeroSection => s._type === "hero");
  const articles = page.sections.filter((s): s is ArticleSection => s._type === "article");
  const blocks = toBlocks(articles);
  const servicePath = relatedServicePath(page, linksIn(blocks.flatMap((b) => b.body)));
  const service = pages.find((p) => p.path === servicePath) ?? pages.find((p) => p.path === "/services/");
  const serviceHero = service?.sections.find((s): s is HeroSection => s._type === "hero");
  const home = pages.find((p) => p.path === "/");
  const homeServices = home?.sections.find((s) => s._type === "homeServices");
  const comparison = home?.sections.find((s) => s._type === "comparison");
  // The banner photo when the page has none: the matching service page's, unless it is a team photo on a white
  // backdrop (it goes grey under the dark shade). Then the home banner's dark city photo, as on the live home page.
  const homeHero = home?.sections.find((s) => s._type === "homeHero");
  const homePhoto = homeHero?._type === "homeHero" ? homeHero.image : undefined;
  const bannerPhoto = serviceHero?.image && !serviceHero.image.src.includes("/team/") ? serviceHero.image : (homePhoto ?? serviceHero?.image);
  const items = homeServices?._type === "homeServices" ? homeServices.items : [];
  return {
    hero: {
      _type: "hero",
      heading: hero?.heading || page.title,
      image: hero?.image ?? bannerPhoto,
      // A borrowed photo gets at least the 0.4 overlay the property management page uses on the same photo, so the white title reads.
      overlay: hero?.image ? hero.overlay : Math.max(serviceHero?.overlay ?? 0.4, 0.4),
      position: hero?.image ? hero.position : bannerPhoto === serviceHero?.image ? serviceHero?.position : "center",
      breadcrumbs: true,
      align: hero?.align,
      hFont: hero?.hFont,
    },
    blocks,
    faqs: page.sections.filter((s): s is FaqSection => s._type === "faq" && s.items.length > 0),
    ctas: page.sections.filter((s): s is CtaSection => s._type === "cta"),
    services: [...items].sort((a, b) => Number(b.href === servicePath) - Number(a.href === servicePath)),
    servicesHeading: homeServices?._type === "homeServices" ? homeServices.heading : "",
    trust: comparison?._type === "comparison" ? comparison.ours.points : [],
    stats: home?.sections.find((s): s is StatsSection => s._type === "stats"),
  };
}

/* ---------- v2 (TTR-3659): FAQ, lists, photos, author, reviews ---------- */

export type Faq = { question: string; answer: string[] };

/**
 * TTR OS writes its FAQ as text: a heading-only block ("Frequently asked questions") followed by one block per
 * question. Those become accordion items; every other block stays in the text. Nothing is dropped.
 */
export function splitFaq(blocks: Block[]): { blocks: Block[]; faqs: Faq[]; faqHeading: string } {
  const at = blocks.findIndex((b) => !b.body.length && /frequently asked|questions/i.test(b.heading));
  if (at < 0) return { blocks, faqs: [], faqHeading: "" };
  const faqs: Faq[] = [];
  let end = at + 1;
  while (end < blocks.length && blocks[end].heading.trim().endsWith("?") && blocks[end].body.length) {
    faqs.push({ question: blocks[end].heading.trim(), answer: blocks[end].body });
    end++;
  }
  if (!faqs.length) return { blocks, faqs: [], faqHeading: "" };
  return { blocks: [...blocks.slice(0, at), ...blocks.slice(end)], faqs, faqHeading: blocks[at].heading };
}

/** A run of the text: plain paragraphs, or the short items that follow a line ending in ":" (shown as a list). */
export type Run = { list: boolean; paras: string[] };

/**
 * Groups a block's paragraphs. "- " bullets are a list. So are the short lines right after a line ending in ":"
 * ("That includes:"), as long as there are two or more; the block's last line stays a paragraph when it closes a
 * list of three or more, since it usually sums up. Numbered and "## " lines stay as they are (Rich renders them).
 */
export function toRuns(paras: string[]): Run[] {
  const runs: Run[] = [];
  const push = (list: boolean, p: string) => {
    const last = runs[runs.length - 1];
    if (last && last.list === list) last.paras.push(p);
    else runs.push({ list, paras: [p] });
  };
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (p.trim().startsWith("- ")) { push(true, p.trim().slice(2)); continue; }
    push(false, p);
    if (!p.trim().endsWith(":")) continue;
    const items: string[] = [];
    let j = i + 1;
    while (j < paras.length && isItem(paras[j])) items.push(paras[j++]);
    if (j === paras.length && items.length >= 3 && items[items.length - 1].length > 90) { items.pop(); j--; }
    if (items.length >= 2) { for (const it of items) push(true, it); i = j - 1; }
  }
  return runs;
}
const isItem = (p: string) => { const t = p.trim(); return !!t && t.length <= 220 && !t.endsWith(":") && !/^(## |- |\d+\.\s)/.test(t); };

/** The opening answer: the first plain paragraph of the first block with text. */
export function openingIndex(blocks: Block[]): number {
  return blocks.findIndex((b) => b.body.some((p) => !!p.trim() && !/^(## |- |\d+\.\s)/.test(p.trim())));
}

/** A stable small number from the page address, so each page picks its photos the same way every time. */
export function seed(path: string): number {
  let h = 0;
  for (const c of path) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** n items from the list, starting at a place set by the page address. */
export function pick<T>(list: readonly T[], path: string, n: number): T[] {
  if (!list.length) return [];
  const s = seed(path) % list.length;
  return Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(s + i) % list.length]);
}

/** Headings as anchors for the "In this guide" menu. */
export function anchor(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "section";
}

/* ---------- The service pages' own sections (TTR-3766: no new design) ---------- */

/** Real photos of the firm, one per section row, never twice on a page (none with the old arrow button). */
const ROW_PHOTOS = [
  { src: "/images/events/desk-review.webp", alt: "Capital Investment LLC advisors reviewing a transaction at a desk", width: 661, height: 636 },
  { src: "/images/events/lounge-meeting.webp", alt: "Advisors meeting with clients in a lounge", width: 603, height: 433 },
  { src: "/images/offices/washington-dc-wide.webp", alt: "Capital Investment LLC logo wall and seating area at the Washington, D.C. office", width: 590, height: 508 },
  { src: "/images/events/two-advisors.webp", alt: "Two Capital Investment LLC advisors talking at an event", width: 661, height: 731 },
  { src: "/images/events/partners-talking.webp", alt: "Capital Investment LLC partners in conversation", width: 693, height: 450 },
  { src: "/images/offices/miami-fl.webp", alt: "Reception area with the illuminated Capital Investment LLC sign at the Miami office", width: 731, height: 635 },
  { src: "/images/events/conversation-2.webp", alt: "Professionals in conversation at an industry event", width: 603, height: 369 },
  { src: "/images/events/advisors-talking.webp", alt: "Capital Investment LLC advisors talking at an event", width: 603, height: 429 },
  { src: "/images/events/networking-group-2.webp", alt: "Guests talking at a Capital Investment LLC networking event", width: 661, height: 731 },
  { src: "/images/events/desk-review-2.webp", alt: "Capital Investment LLC advisors reviewing a transaction at a desk", width: 545, height: 427 },
  { src: "/images/events/three-professionals.webp", alt: "Three professionals in conversation at an industry event", width: 661, height: 731 },
  { src: "/images/offices/tysons-va.webp", alt: "Courthouse Center sign listing Capital Investment LLC at the Tysons, VA office", width: 1462, height: 1241 },
  { src: "/images/offices/bethesda-md.webp", alt: "Capital Investment LLC office building in Bethesda, MD", width: 1462, height: 1271 },
];

/** The landlord and tenant representation page's banner: the team photo, as on every service page. */
const SERVICE_BANNER = { src: "/images/team/group-photo-white-2.webp", alt: "The Capital Investment LLC team", width: 1200, height: 631 };

/** A block's paragraphs as the service pages' text and cream item cards: lines after a line ending in ":" become items. */
function textAndItems(body: string[]): { text: string[]; items: Item[] } {
  const text: string[] = [];
  const items: Item[] = [];
  for (const r of toRuns(body)) {
    if (r.list) items.push(...r.paras.map((p) => ({ title: p.trim(), text: [] })));
    else if (items.length) items.push(...r.paras.map((p) => ({ title: "", text: [p] })));
    else text.push(...r.paras);
  }
  return { text, items };
}

/**
 * A TTR OS page as the site's own service page sections, in the order of /services/landlord-and-tenant-representation/:
 * the team photo banner (hero), the first section beside a photo with Let's Chat (intro), every other section as a
 * row of the "Tailored services" block (splitStack: heading, text, cream item cards, a photo beside), the FAQ
 * (faq) and the consultation box (cta). Every word is the page's own, in order; nothing is added but the site's
 * own button label and consultation words.
 */
export function asServiceSections(page: Page, settings: { consultationHeading?: string; consultationText?: string }): Section[] {
  const own = page.sections.find((s): s is HeroSection => s._type === "hero");
  const articles = page.sections.filter((s): s is ArticleSection => s._type === "article");
  const split = splitFaq(toBlocks(articles));
  const blocks = split.blocks.filter((b) => b.body.length || b.heading);
  const photos = [...ROW_PHOTOS];
  const next = () => photos.shift();
  const out: Section[] = [
    { _type: "hero", _key: "ttr-hero", heading: own?.heading || page.title, image: own?.image ?? SERVICE_BANNER, overlay: own?.image ? own.overlay : 0.4, position: own?.image ? own.position : "top", hFont: "serif" },
  ];
  // Opening text and the first section together, as the service pages' intro.
  const lead: Block[] = [];
  while (blocks.length && (!blocks[0].heading || !lead.length)) {
    lead.push(blocks.shift()!);
    if (lead[lead.length - 1].heading) break;
  }
  if (lead.length) {
    const heading = lead.find((b) => b.heading)?.heading || page.title;
    out.push({ _type: "intro", _key: "ttr-intro", heading: accentLast(heading), text: lead.flatMap((b) => b.body), image: next()!, imageSide: "right", button: { label: "Let's Chat", href: "#chat" }, hFont: "serif" });
  }
  // Heading-only blocks introduce the rows after them, as the "Tailored services" heading does.
  let group: SplitStackSection | null = null;
  blocks.forEach((b, i) => {
    if (!b.body.length) {
      group = { _type: "splitStack", _key: `ttr-split-${i}`, heading: accentLast(b.heading), text: [], rows: [], hFont: "serif" };
      out.push(group);
      return;
    }
    if (!group) {
      group = { _type: "splitStack", _key: `ttr-split-${i}`, text: [], rows: [], hFont: "serif" };
      out.push(group);
    }
    const { text, items } = textAndItems(b.body);
    group.rows.push({ heading: accentLast(b.heading), text, items, image: next(), imageSide: group.rows.length % 2 ? "left" : "right" });
  });
  if (split.faqs.length) out.push({ _type: "faq", _key: "ttr-faq", heading: accentLast(split.faqHeading || "Frequently asked questions"), items: split.faqs.map((f) => ({ question: f.question, answer: f.answer })), hFont: "serif" });
  // The firm's real Google reviews before the consultation box (TTR-6238)
  out.push({ _type: "reviews", _key: "ttr-reviews", heading: "What our clients say" });
  const cta = page.sections.find((s): s is CtaSection => s._type === "cta");
  if (cta) out.push(cta);
  else if (settings.consultationHeading) out.push({ _type: "cta", _key: "ttr-cta", heading: settings.consultationHeading, text: settings.consultationText ? [settings.consultationText] : [], button: { label: "Let's Chat", href: "#chat" } });
  return out;
}
