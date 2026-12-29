import { breadcrumbSchema, faqSchema, personSchema, serviceSchema } from "./schema.ts";
import type { FaqSection, Page, Section, Seo, TeamMember } from "./types.ts";

/*
 * A page's own JSON-LD (not the firm and office blocks every page carries from the layout).
 * seo.schema in Sanity, when it holds valid JSON-LD, is used as written: it is what the TTR OS page fixer
 * writes, and the loader (scripts/load-pages.ts) seeds it with exactly what is built here (TTR-3851).
 * Empty or invalid: the code builds it, as before.
 */

type Ld = Record<string, unknown>;
const isObj = (v: unknown): v is Ld => typeof v === "object" && v !== null && !Array.isArray(v);

/** JSON-LD objects from seo.schema (one object or a list), or null when empty or not valid JSON. */
const BUSINESS = /^(Organization|Corporation|LocalBusiness|RealEstateAgent|ProfessionalService|LegalService|FinancialService|.*Business)$/;
/** Pure: whether a JSON-LD node is a business or organization (by its @type). */
export function isBusinessNode(n: Record<string, unknown>): boolean {
  const t = n["@type"];
  return (Array.isArray(t) ? t : [t]).some((x) => typeof x === "string" && BUSINESS.test(x));
}

export function seoSchema(seo: Pick<Seo, "schema"> | undefined): Ld[] | null {
  const text = typeof seo?.schema === "string" ? seo.schema.trim() : "";
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    // A business block typed into a page's own schema field would repeat the firm, which the site shell already describes on every page
    // (lib/schema.ts): TTR OS counts two top-level business blocks on one page as a duplicate (TTR-5671). Those are left out.
    const list = (Array.isArray(parsed) ? parsed : [parsed]).filter(isObj).filter((n) => !isBusinessNode(n));
    return list.length ? list : null;
  } catch {
    return null;
  }
}

export type Crumb = { label: string; href?: string; path: string };

/** Breadcrumb trail from the URL: each parent path that is a page. */
export function trail(page: Page, pages: Page[]): Crumb[] {
  const parts = page.path.split("/").filter(Boolean);
  const items: Crumb[] = [{ label: "Home", href: "/", path: "/" }];
  parts.forEach((_, i) => {
    const path = `/${parts.slice(0, i + 1).join("/")}/`;
    const p = pages.find((x) => x.path === path);
    if (p) items.push({ label: p.title, href: path === page.path ? undefined : path, path });
  });
  return items;
}

/** The blocks app/(site)/[[...slug]]/page.tsx builds for a page: breadcrumbs (not on home), the service (service pages), the FAQ. */
export function pageJsonLd(page: Page, crumbs: Crumb[], sections: Section[] = page.sections): Ld[] {
  const faqs = sections.flatMap((s) => (s._type === "faq" ? (s as FaqSection).items : []));
  return [
    ...(page.path !== "/" ? [breadcrumbSchema(crumbs.map((c) => ({ name: c.label, path: c.path })))] : []),
    ...(page.group === "services" && page.path !== "/services/" ? [serviceSchema(page.title, page.seo.description, page.path)] : []),
    ...(faqs.length ? [faqSchema(faqs)] : []),
  ];
}

/** The blocks a team profile builds: the person and the breadcrumbs. */
export function teamJsonLd(m: TeamMember): Ld[] {
  const path = `/team/${m.slug}/`;
  return [personSchema(m, path), breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Our Team", path: "/our-team/" }, { name: m.name, path }])];
}
