import { merge } from "./merge.ts";
import { dataset, projectId } from "../sanity/env.ts";
import { mendSlips } from "./text-slips.ts";
import type { Img, Page, Section, TeamMember } from "./types.ts";

/*
 * Sanity documents -> the site's content shapes, merged over the built-in content (lib/data).
 * Pure (no fetch, no server-only), so the loader's tests run the exact code the pages use.
 */

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Sanity image object -> Img. The asset reference already carries the file id
 * and size ("image-<id>-<w>x<h>-<ext>"), so no dereferencing is needed.
 */
function sanityImage(v: Loose): Img | null {
  const ref = isObj(v.asset) ? String(v.asset._ref ?? "") : "";
  const m = ref.match(/^image-([a-f0-9]+)-(\d+)x(\d+)-(\w+)$/);
  if (!m) return null;
  return { src: `https://cdn.sanity.io/images/${projectId}/${dataset}/${m[1]}-${m[2]}x${m[3]}.${m[4]}`, alt: String(v.alt ?? ""), width: Number(m[2]), height: Number(m[3]) };
}

/**
 * An image that is still one of the site's own files (TTR-3851): the loader writes { src, width, height, alt }
 * with no uploaded asset, so pages keep the optimized copies in public/_img. An image uploaded in /cms wins.
 */
function localImage(v: Loose): Img | null {
  if (typeof v.src !== "string" || !v.src.startsWith("/images/")) return null;
  const width = Number(v.width), height = Number(v.height);
  if (!(width > 0 && height > 0)) return null;
  return { src: v.src, alt: String(v.alt ?? ""), width, height };
}

/** Walks CMS data: images become Img, Sanity bookkeeping keys (_id, _rev, _key on items, …) are dropped, known typing slips are mended. */
export function fromCms(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(fromCms).filter((x) => x !== null && x !== undefined);
  if (typeof v === "string") return mendSlips(v);
  if (!isObj(v)) return v;
  if (v._type === "altImage" || (isObj(v.asset) && typeof v.asset._ref === "string")) return sanityImage(v) ?? localImage(v);
  const out: Loose = {};
  for (const [k, x] of Object.entries(v)) {
    if (k.startsWith("_") && k !== "_type" && k !== "_key") continue;
    out[k] = fromCms(x);
  }
  return out;
}

/** Every list a section component reads exists, even when an editor emptied the field. */
const LISTS = ["text", "items", "tabs", "rows", "blocks", "slides", "markets", "members", "offices", "openings", "jobs", "body", "words", "galleryLeft", "galleryRight"];
export function normalizeSection(raw: unknown): Section | null {
  if (!isObj(raw) || typeof raw._type !== "string") return null;
  const s: Loose = { ...raw };
  for (const key of LISTS) if (key in s && !Array.isArray(s[key])) s[key] = [];
  // Card items read `text`; Beyond the Deal appearances (spotlight) have none.
  if (Array.isArray(s.items) && s._type !== "spotlight") s.items = (s.items as Loose[]).map((it) => (isObj(it) && "title" in it && !Array.isArray(it.text) && !("body" in it) && !("answer" in it) ? { ...it, text: [] } : it));
  return s as Section;
}

/** Page documents over the built-in pages (by path). Built-in pages with no document stay as they are. Sorted by `order`. */
export function mergePages(cms: Loose[] | null | undefined, fallback: Page[]): Page[] {
  if (!cms?.length) return fallback;
  const byPath = new Map(fallback.map((p) => [p.path, p]));
  const merged = cms.map((doc) => {
    const c = fromCms(doc) as Partial<Page>;
    const base = byPath.get(c.path ?? "") ?? { path: c.path ?? "", title: c.title ?? "", group: "company" as const, order: 99, seo: { title: c.title ?? "", description: "" }, sections: [] };
    const page = merge(base, c);
    return { ...page, sections: page.sections.map(normalizeSection).filter((s): s is Section => !!s) };
  });
  const missing = fallback.filter((f) => !merged.some((m) => m.path === f.path));
  // Equal `order` values (Sanity returns those in no set order) keep the built-in order, then new pages by address.
  const at = (p: Page) => { const i = fallback.findIndex((f) => f.path === p.path); return i < 0 ? fallback.length : i; };
  return [...merged, ...missing].sort((a, b) => a.order - b.order || at(a) - at(b) || a.path.localeCompare(b.path));
}

/** Team member documents over the built-in team (by slug). Built-in members with no document stay as they are. */
export function mergeTeam(cms: Loose[] | null | undefined, fallback: TeamMember[]): TeamMember[] {
  if (!cms?.length) return fallback;
  const bySlug = new Map(fallback.map((m) => [m.slug, m]));
  const merged = cms.map((doc) => {
    const c = fromCms({ ...doc, slug: isObj(doc.slug) ? doc.slug.current : doc.slug }) as Partial<TeamMember>;
    const base = bySlug.get(c.slug ?? "") ?? { slug: c.slug ?? "", name: c.name ?? "", role: "", order: 99, bio: [], seo: { title: `${c.name ?? ""} - Capital Investment LLC`, description: "" } };
    return merge(base, c);
  });
  const missing = fallback.filter((f) => !merged.some((m) => m.slug === f.slug));
  return [...merged, ...missing];
}
