import { getPages } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

/*
 * /llms.txt (llmstxt.org): a short plain list of the main pages for AI assistants (TTR-5671). Built from the pages' own SEO titles
 * and descriptions, so it says nothing the site does not already say. Legal pages, forms and noindex pages are left out.
 * Rebuilt at most once an hour, like the sitemap.
 */
export const revalidate = 3600;

export async function GET() {
  const pages = (await getPages()).filter((p) => !p.seo.noIndex && p.group !== "legal" && p.group !== "forms" && (p.seo.title || p.title));
  const home = pages.find((p) => p.path === "/");
  const line = (p: (typeof pages)[number]) => `- [${(p.seo.title || p.title).trim()}](${absoluteUrl(p.path)})${p.seo.description ? `: ${p.seo.description.trim()}` : ""}`;
  const groups: [string, string][] = [["company", "Company"], ["services", "Services"], ["locations", "Locations"]];
  const body = [
    "# Capital Investment LLC",
    "",
    ...(home?.seo.description ? [`> ${home.seo.description.trim()}`, ""] : []),
    ...(home ? [line(home), ""] : []),
    ...groups.flatMap(([g, name]) => {
      const rows = pages.filter((p) => p.group === g && p.path !== "/").sort((a, b) => a.order - b.order);
      return rows.length ? [`## ${name}`, "", ...rows.map(line), ""] : [];
    }),
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
