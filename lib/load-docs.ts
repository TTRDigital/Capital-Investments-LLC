import { fallbackPages } from "./data/pages.ts";
import { fallbackTeam } from "./data/team.ts";
import { withAreaLinks, withTeamBanners } from "./hero-override.ts";
import { withTextingWords } from "./texting.ts";
import { applyMemberTitles, fixDavidTitle } from "./title-override.ts";
import { applyTeamOrder } from "./team-order.ts";
import { pageJsonLd, teamJsonLd, trail } from "./page-schema.ts";
import type { Img, Page, TeamMember } from "./types.ts";

/*
 * The site's pages and team profiles as Sanity documents (TTR-3851), for an add-missing load through
 * TTR OS (POST /api/v1/seo/sanity-docs, which only creates ids that don't exist yet).
 *
 * - Built from the content the site renders today: lib/data with the same overrides lib/content.ts applies
 *   (all of them leave a page that already has them unchanged), so the words are the live words.
 * - Each page keeps its own sections, field for field (sanity/schemaTypes). Images stay the site's own files:
 *   { _type: "altImage", alt, src, width, height } with no uploaded asset (lib/cms.ts reads them back).
 * - seo.schema holds the JSON-LD the page builds today (lib/page-schema.ts), so the page fixer edits what is live.
 * - Deterministic: the same content gives the same ids, keys and bytes.
 */

type Doc = { _id: string; _type: string } & Record<string, unknown>;

/** Sanity array member type for an array field, by field name (and section type for "items"). Same map as scripts/seed.ts. */
export function memberType(field: string, parentType?: string): string | undefined {
  if (field === "items") return parentType === "splitAccordion" ? "accordionItem" : parentType === "faq" ? "faqItem" : parentType === "stats" ? "statItem" : parentType === "spotlight" ? "spotlightItem" : "item";
  return (
    {
      tabs: "tab",
      rows: "stackRow",
      blocks: "serviceBlock",
      slides: "serviceSlide",
      markets: "market",
      members: "carouselMember",
      jobs: "job",
      openings: "link",
      cities: "link",
      links: "subSubMenuItem",
      footerQuickLinks: "link",
      footerServiceLinks: "link",
      offices: "office",
      social: "socialLink",
      menu: "menuItem",
    } as Record<string, string>
  )[field];
}

const isImg = (v: unknown): v is Img =>
  !!v && typeof v === "object" && !Array.isArray(v) && typeof (v as Img).src === "string" && (v as Img).src.startsWith("/") && "alt" in v && "width" in v && "height" in v;

/** A built-in value as a Sanity value: images as local altImage, array objects keyed and typed, empty values left out. */
export function toSanity(v: unknown, field = "", parentType?: string): unknown {
  if (isImg(v)) return { _type: "altImage", alt: v.alt, src: v.src, width: v.width, height: v.height };
  if (Array.isArray(v)) {
    const used = new Set<string>();
    return v
      .filter((x) => x !== undefined && x !== null && x !== "")
      .map((item, i) => {
        if (!item || typeof item !== "object") return item;
        const own = (item as { _key?: unknown; _type?: unknown })._key;
        let key = typeof own === "string" && own && !used.has(own) ? own : `${field.slice(0, 1) || "k"}${i}`;
        while (used.has(key)) key = `${key}x`;
        used.add(key);
        if (isImg(item)) return { _key: key, ...(toSanity(item) as object) };
        const t = field === "sections" ? undefined : memberType(field, parentType);
        const conv = toSanity(item, field, t ?? ((item as { _type?: string })._type as string | undefined)) as Record<string, unknown>;
        return { _key: key, ...(t && !conv._type ? { _type: t } : {}), ...conv };
      });
  }
  if (v && typeof v === "object") {
    const obj = v as Record<string, unknown>;
    const type = typeof obj._type === "string" ? obj._type : parentType;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(obj)) {
      if (x === undefined || x === null || x === "" || k === "_key") continue;
      out[k] = toSanity(x, k, type);
    }
    return out;
  }
  return v;
}

export const pageId = (path: string) => `page-${path === "/" ? "home" : path.replace(/^\/|\/$/g, "").replace(/\//g, "--")}`;
export const memberId = (slug: string) => `teamMember-${slug}`;

/** The pages and team as the site renders them with no Sanity documents (lib/content.ts). */
export function renderedPages(pages: Page[] = fallbackPages): Page[] {
  return withTextingWords(withAreaLinks(withTeamBanners(fixDavidTitle(pages))));
}
export function renderedTeam(team: TeamMember[] = fallbackTeam): TeamMember[] {
  return applyMemberTitles(applyTeamOrder(team));
}

const seoDoc = (seo: Page["seo"], schema: unknown[]) => ({ _type: "seo", ...(toSanity({ ...seo, schema: JSON.stringify(schema) }) as object) });

/**
 * `order` is the page's place in the site's own list (1, 2, 3, ...). With no documents the site lists pages in
 * lib/data order and ignores `order`; with documents it sorts by `order`. Equal or out-of-place values there
 * (e.g. /offices/ and /about-us/ both 24) would move pages in the HTML sitemap, so the list position is stored.
 */
export function pageDocs(pages: Page[] = renderedPages()): Doc[] {
  return pages.map((p, i) => {
    const { sections, seo, ...rest } = p;
    return { _id: pageId(p.path), _type: "page", ...(toSanity({ ...rest, order: i + 1 }) as object), sections: toSanity(sections, "sections"), seo: seoDoc(seo, pageJsonLd(p, trail(p, pages))) } as Doc;
  });
}

export function teamDocs(team: TeamMember[] = renderedTeam()): Doc[] {
  return team.map((m) => {
    const { slug, seo, ...rest } = m;
    return { _id: memberId(slug), _type: "teamMember", ...(toSanity(rest) as object), slug: { _type: "slug", current: slug }, seo: seoDoc(seo, teamJsonLd(m)) } as Doc;
  });
}

/** Every page and team profile, in site order. */
export function loadDocs(): Doc[] {
  return [...pageDocs(), ...teamDocs()];
}
