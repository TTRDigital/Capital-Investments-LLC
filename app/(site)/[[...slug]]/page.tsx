import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPage, getPages, getSiteSettings, getTeam } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";
import { breadcrumbSchema, faqSchema, serviceSchema, spotlightSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui/JsonLd";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import type { Page } from "@/lib/types";
import { fallbackPages } from "@/lib/data/pages";
import { DESIGN_ATTR, asServiceSections, isContentPage } from "@/lib/content-page";
import { ContentSchema } from "@/components/sections/ContentParts";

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
  const page = await getPage(toPath((await params).slug));
  if (!page) return {};
  const heroImg = page.sections.find((s) => s._type === "hero" || s._type === "homeHero") as { image?: Page["seo"]["image"] } | undefined;
  return pageMetadata(page.seo, page.path, heroImg?.image);
}

/** Breadcrumb trail from the URL: each parent path that is a page. */
function trail(page: Page, pages: Page[]) {
  const parts = page.path.split("/").filter(Boolean);
  const items: { label: string; href?: string; path: string }[] = [{ label: "Home", href: "/", path: "/" }];
  parts.forEach((_, i) => {
    const path = `/${parts.slice(0, i + 1).join("/")}/`;
    const p = pages.find((x) => x.path === path);
    if (p) items.push({ label: p.title, href: path === page.path ? undefined : path, path });
  });
  return items;
}

export default async function SitePage({ params }: { params: Promise<Params> }) {
  const path = toPath((await params).slug);
  const [page, pages, settings, team] = await Promise.all([getPage(path), getPages(), getSiteSettings(), getTeam()]);
  if (!page) notFound();
  const crumbs = trail(page, pages);
  // A page TTR OS wrote is laid out in the service pages' own sections (TTR-3659, TTR-3766: no new design).
  const ttr = isContentPage(page, BUILT_IN);
  const sections = ttr ? asServiceSections(page, settings) : page.sections;
  const faqs = sections.flatMap((s) => (s._type === "faq" ? s.items : []));
  return (
    <>
      {path !== "/" ? <JsonLd data={breadcrumbSchema(crumbs.map((c) => ({ name: c.label, path: c.path })))} /> : null}
      {page.group === "services" && path !== "/services/" ? <JsonLd data={serviceSchema(page.title, page.seo.description, page.path)} /> : null}
      {faqs.length ? <JsonLd data={faqSchema(faqs)} /> : null}
      {sections.map((s, i) => (s._type === "spotlight" ? <JsonLd key={`spot-${i}`} data={spotlightSchema(s.items, page.path)} /> : null))}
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
