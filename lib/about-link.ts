import type { SiteSettings } from "@/lib/types";

/**
 * The About Us page (/about-us/) is new in the redesign. Sanity holds the menu
 * and footer for the live site too, so the links are added here, after the
 * settings are loaded: "About Us" first in the About dropdown, and the footer's
 * "About Us" link pointed at it. "Blog" goes last in the same dropdown, since the
 * blog page lists the guides (lib/guides.ts). Service Area is reduced to the four states, Careers to one link. Remove this (and its call in lib/content.ts)
 * once the links are in Sanity.
 */
export const ABOUT_PATH = "/about-us/";
const BLOG_PATH = "/blog/";

const fixSuite = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o).replace(/Suite 110\b/g, "Suite 460"));

export function withAboutLinks(s: SiteSettings): SiteSettings {
  const menu = s.menu.map((item) =>
    item.label === "About" && !item.children?.some((c) => c.href === ABOUT_PATH)
      ? { ...item, children: [{ label: "About Us", href: ABOUT_PATH }, ...(item.children ?? [])] }
      : item,
  );
  // Service Area: just the states; each state page links its cities (lib/hero-override.ts).
  const states = [
    { label: "Florida", href: "/locations/miami-florida/" },
    { label: "Washington DC", href: "/locations/washington-dc/" },
    { label: "Virginia", href: "/locations/virginia/" },
    { label: "Maryland", href: "/locations/maryland/" },
  ];
  const menu2 = menu.map((item) => {
    if (item.label === "Service Area") return { ...item, children: states };
    // Careers is one link; its page lets people choose Miami FL or Washington DC Metro.
    if (item.label === "About") {
      const children = (item.children ?? []).filter((c) => c.href !== BLOG_PATH).map((c) => (c.href === "/careers/" ? { label: c.label, href: c.href } : c));
      return { ...item, children: [...children, { label: "Blog", href: BLOG_PATH }] };
    }
    return item;
  });
  const footerQuickLinks = s.footerQuickLinks.map((l) => (l.label === "About Us" ? { ...l, href: ABOUT_PATH } : l));
  // Tysons office moved to Suite 460 (Reza, Nov 2026); Sanity still says Suite 110.
  const offices = s.offices.map((o) => (o.key === "tysons" ? fixSuite(o) : o));
  return { ...s, menu: menu2, footerQuickLinks, offices };
}
