import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPage, getPageAddition, getPages, getSiteSettings, getTeam } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";
import { pageJsonLd, seoSchema, trail } from "@/lib/page-schema";
import { JsonLd } from "@/components/ui/JsonLd";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import type { Page } from "@/lib/types";
import { fallbackPages } from "@/lib/data/pages";
import { DESIGN_ATTR, asServiceSections, isContentPage } from "@/lib/content-page";
import { ContentSchema } from "@/components/sections/ContentParts";
import { applyToPage } from "@/lib/page-addition";
import { additionTest } from "@/lib/addition-test";

/** Paths of the site's own pages. Any other page made only of text sections is a TTR OS page (lib/content-page.ts). */
const BUILT_IN = new Set(fallbackPages.map((p) => p.path));

/* Every page except team members: home, services, service areas, company, legal and form pages. */

// A path that was not built ahead is rendered on request: in draft preview (lib/preview.ts) that is how an
// unpublished page (e.g. TTR OS's scratch draft) shows. For visitors nothing changes: published content has no
// such path, so the page is not found and it is the same 404 as before.
export const dynamicParams = true;

type Params = { slug?: string[] };
const toPath = (slug?: string[]) => (slug?.length ? `/${slug.join("/")}/` : "/");

export async function generateStaticParams(): Promise<Params[]> {
  const pages = await getPages();
  return pages.map((p) => ({ slug: p.path === "/" ? [] : p.path.split("/").filter(Boolean) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const path = toPath((await params).slug);
  const test = additionTest(path);
  const page = await getPage(test?.base ?? path);
  if (!page) return {};
  const heroImg = page.sections.find((s) => s._type === "hero" || s._type === "homeHero") as { image?: Page["seo"]["image"] } | undefined;
  const meta = pageMetadata(page.seo, page.path, heroImg?.image);
  return test ? { ...meta, robots: { index: false, follow: false } } : meta;
}

export default async function SitePage({ params }: { params: Promise<Params> }) {
  const path = toPath((await params).slug);
  // A preview-only test address shows a real page with a fixed addition (lib/addition-test.ts); on the live site it is a 404.
  const test = additionTest(path);
  const [own, add, pages, settings, team] = await Promise.all([
    getPage(test?.base ?? path),
    test ? test.add : getPageAddition(path),
    getPages(),
    getSiteSettings(),
    getTeam(),
  ]);
  if (!own) notFound();
  // A published TTR OS page addition (lib/page-addition.ts, TTR-4331): the H1, the opening words and added sections, in this
  // page's own sections. No addition, or one with nothing in it: the page is exactly as before.
  const page = applyToPage(own, add);
  const crumbs = trail(page, pages);
  // A page TTR OS wrote is laid out in the service pages' own sections (TTR-3659, TTR-3766: no new design).
  const ttr = isContentPage(page, BUILT_IN);
  const sections = ttr ? asServiceSections(page, settings) : page.sections;
  // The page's own JSON-LD: seo.schema from Sanity when it is valid, else built here (lib/page-schema.ts).
  const ld = seoSchema(page.seo) ?? pageJsonLd(page, crumbs, sections);
  return (
    <>
      {ld.map((d, i) => <JsonLd key={i} data={d} />)}
      {ttr ? (
        <div {...DESIGN_ATTR}>
          <ContentSchema page={page} faqs={[]} image="/images/team/group-photo-white-2.webp" />
          {sections.map((s, i) => <SectionRenderer key={s._key ?? i} section={s} ctx={{ settings, team, pages, crumbs }} />)}
        </div>
      ) : (
        page.sections.map((s, i) => <SectionRenderer key={s._key ?? i} section={s} ctx={{ settings, team, pages, crumbs }} />)
      )}
    </>
  );
}
