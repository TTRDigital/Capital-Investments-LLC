import "server-only";
import { cache } from "react";
import { sanityFetch } from "@/lib/sanity/fetch";
import { merge } from "@/lib/merge";
import { fromCms, mergePages, mergeTeam } from "@/lib/cms";
import { fallbackSettings } from "@/lib/data/site";
import { fallbackPages } from "@/lib/data/pages";
import { fallbackTeam } from "@/lib/data/team";
import { guidesOf, type Guide } from "@/lib/guides";
import { applyTeamOrder } from "@/lib/team-order";
import { applyMemberTitles, fixDavidTitle } from "@/lib/title-override";
import { withAboutLinks } from "@/lib/about-link";
import { withAreaLinks, withTeamBanners } from "@/lib/hero-override";
import type { Office, Page, Post, SiteSettings, TeamMember } from "@/lib/types";

/* ==========================================================================
   Content layer
   Every page reads through these functions. Sanity values win when present;
   anything missing falls back to lib/data, so the site works before the CMS
   is filled in, and an empty field never breaks a page.
   ========================================================================== */

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);

/* ---------- Settings ---------- */

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const cms = await sanityFetch<Loose>(`*[_id == "siteSettings"][0]`, {}, ["siteSettings"]);
  return withAboutLinks(merge(fallbackSettings, fromCms(cms)));
});

export async function getOffice(key: string): Promise<Office | undefined> {
  return (await getSiteSettings()).offices.find((o) => o.key === key);
}

/* ---------- Pages ---------- */

export const getPages = cache(async (): Promise<Page[]> => {
  const cms = await sanityFetch<Loose[]>(`*[_type == "page" && defined(path)] | order(order asc)`, {}, ["page"]);
  return withAreaLinks(withTeamBanners(fixDavidTitle(mergePages(cms, fallbackPages))));
});

export async function getPage(path: string): Promise<Page | undefined> {
  return (await getPages()).find((p) => p.path === path);
}

/** The published guides TTR OS saved as pages, for the blog page (lib/guides.ts). */
export const getGuides = cache(async (): Promise<Guide[]> => {
  const cms = await sanityFetch<Loose[]>(`*[_type == "page" && defined(path)] | order(_createdAt desc)`, {}, ["page"], { publishedOnly: true });
  return guidesOf(fixDavidTitle(mergePages(cms, [])), new Set(fallbackPages.map((p) => p.path)), cms?.map((d) => String(d.path)));
});

/* ---------- Team ---------- */

export const getTeam = cache(async (): Promise<TeamMember[]> => {
  const cms = await sanityFetch<Loose[]>(`*[_type == "teamMember" && defined(slug.current)] | order(order asc)`, {}, ["teamMember"]);
  return applyMemberTitles(applyTeamOrder(mergeTeam(cms, fallbackTeam)));
});

export async function getTeamMember(slug: string) {
  return (await getTeam()).find((m) => m.slug === slug);
}

/* ---------- Blog ---------- */

/** Blog posts, newest first; in draft preview unpublished ones too, unless `publishedOnly` (the blog page). There is no built-in fallback: with no posts in Sanity the list is empty. */
export const getPosts = cache(async (publishedOnly = false): Promise<Post[]> => {
  const cms = await sanityFetch<Loose[]>(
    `*[_type == "post" && defined(slug.current) && defined(date)] | order(date desc){..., "author": author->{ "slug": slug.current, name, role }}`,
    {},
    ["post", "teamMember"],
    { publishedOnly },
  );
  return (cms ?? []).map((doc) => {
    const c = fromCms({ ...doc, slug: isObj(doc.slug) ? doc.slug.current : doc.slug }) as Partial<Post> & { seo?: Partial<Post["seo"]> };
    const title = c.title ?? "";
    return {
      slug: String(c.slug ?? ""),
      title,
      date: String(c.date ?? ""),
      excerpt: c.excerpt || undefined,
      image: c.image ?? undefined,
      body: Array.isArray(c.body) ? c.body : [],
      author: c.author?.slug ? c.author : undefined,
      seo: { title: c.seo?.title || `${title} | Capital Investment LLC`, description: c.seo?.description || c.excerpt || "", noIndex: c.seo?.noIndex, image: c.seo?.image ?? c.image ?? undefined },
    };
  });
});

export async function getPost(slug: string) {
  return (await getPosts()).find((p) => p.slug === slug);
}
