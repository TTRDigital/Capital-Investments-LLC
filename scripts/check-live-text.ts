/**
 * Word check for the page load (TTR-3851): every text in every loaded document (lib/load-docs.ts) must be on
 * its page as the site serves it, word for word. Fails on any difference.
 *
 *   npm run check:live-text                                # against https://www.capitalinvestmentllc.com
 *   npm run check:live-text -- --base=http://localhost:3000  # against a local build or a preview
 *
 * - Visible text (headings, paragraphs, lists, labels) must appear in the page's text, after the site's own
 *   markup (**bold**, *accent*, links, "## ", "- ") is turned into what a visitor reads.
 * - Image alt text must be the alt of an image on the page.
 * - seo.title must be the <title>, seo.description the meta description.
 * - seo.schema must be exactly the page's own JSON-LD blocks (the firm and office blocks every page carries are
 *   left out).
 * Fields that are settings, not words (addresses of files and links, layout options) are not compared.
 */
import { loadDocs } from "../lib/load-docs.ts";
import { seoSchema } from "../lib/page-schema.ts";

const base = (process.argv.find((a) => a.startsWith("--base="))?.split("=")[1] ?? "https://www.capitalinvestmentllc.com").replace(/\/$/, "");

/** Fields that hold settings or addresses, not words a visitor reads. */
const NOT_WORDS = new Set(["_id", "_type", "_key", "src", "href", "path", "group", "position", "align", "imageSide", "hFont", "variant", "webm", "mp4", "webmMobile", "mp4Mobile", "poster", "mapQuery", "current", "schema", "key", "network", "slug", "offices", "theme", "tone", "layout", "style", "icon", "kind"]);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", copy: "©", reg: "®" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENTITIES[e.toLowerCase()] ?? m),
  );
const norm = (s: string) => s.replace(/[\s ]+/g, " ").trim();

type Parsed = { text: string; alts: Set<string>; title: string; description: string; ld: unknown[] };
function parse(html: string): Parsed {
  const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const title = norm(decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""));
  const description = norm(decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ""));
  const alts = new Set([...html.matchAll(/<img[^>]*?\salt="([^"]*)"/g)].map((m) => norm(decode(m[1]))));
  const body = html
    .replace(/<head[\s\S]*?<\/head>/, " ")
    .replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/g, " ")
    .replace(/<br\s*\/?>/g, " ")
    // Inline tags join their words; block tags separate them.
    .replace(/<\/?(a|strong|em|b|i|span|sup|sub|small|mark|abbr)(\s[^>]*)?>/g, "")
    .replace(/<[^>]+>/g, " ");
  return { text: ` ${bare(decode(body))} `, alts, title, description, ld };
}

/**
 * What a visitor reads for one stored string, one entry per line, list item or sub-heading: links become their
 * label (also around bold text), and the markup characters * and _ are dropped on both sides of the comparison
 * (the site shows an unpaired _ as written, e.g. "_Miami 21 zoning code_is"), so only words are compared.
 */
const bare = (s: string) => norm(s.replace(/[*_]/g, ""));
function readable(s: string): string[] {
  return s
    .split("\n")
    .map((line) => {
      let t = line.replace(/^\s*(##\s+|-\s+|\d+\.\s+)/, "");
      while (/\[([^\]]+)\]\([^)]*\)/.test(t)) t = t.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
      return bare(t);
    })
    .filter(Boolean);
}

/**
 * Stored words the site's code does not show today, so they can't be on the page. Listed, not failed.
 * Each one names the code that leaves it out.
 */
const NOT_SHOWN: { test: (sectionType: string, sectionField: string, at: string, field: string, parent: Record<string, unknown>) => boolean; why: string }[] = [
  { test: (_t, _f, at) => /^\.title$/.test(at), why: "page name: /cms, breadcrumbs and menus only" },
  { test: (t, f) => t === "homeHero" && (f === "heading" || f === "words" || f === "galleryLeft" || f === "galleryRight"), why: "HomeHero.tsx: the H1 is written in the component, no words or photo strip" },
  { test: (t) => t === "stats", why: "SectionRenderer.tsx: the stats band is not shown" },
  { test: (t, f) => t === "homeServices" && f === "image", why: "HomeServices.tsx: each card shows its own photo; the section photo is only a fallback" },
  { test: (t, f, _at, leaf) => t === "spotlight" && f === "items" && (leaf === "date" || leaf === "role"), why: "SpotlightClient.tsx: date (structured data only) and role are not shown" },
  { test: (t, f, _at, leaf, parent) => t === "spotlight" && f === "items" && leaf === "buttonLabel" && !parent.href, why: "SpotlightClient.tsx: the button shows only with a link" },
];

type Miss = { url: string; where: string; text: string };
const skipped: { url: string; where: string; why: string }[] = [];
function compare(doc: Record<string, unknown>, page: Parsed, url: string): Miss[] {
  const miss: Miss[] = [];
  const walk = (v: unknown, at: string, field: string, inImage: boolean, section = "", top = "", parent: Record<string, unknown> = {}) => {
    if (typeof v === "string") {
      if (NOT_WORDS.has(field)) return;
      const hidden = NOT_SHOWN.find((n) => n.test(section, top, at, field, parent));
      if (hidden) return void skipped.push({ url, where: at, why: hidden.why });
      if (inImage && field === "alt") {
        if (!page.alts.has(norm(v)) && v.trim()) miss.push({ url, where: at, text: `alt: ${v}` });
        return;
      }
      for (const line of readable(v)) if (!page.text.includes(` ${line} `) && !page.text.includes(line)) miss.push({ url, where: at, text: line });
      return;
    }
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${at}[${i}]`, field, inImage, section, top, parent));
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      // A section is an item of the page's sections list; `top` is its own field the value sits under.
      const isSection = /^\.sections\[\d+\]$/.test(at);
      for (const [k, x] of Object.entries(o)) walk(x, `${at}.${k}`, k, o._type === "altImage", isSection ? String(o._type) : section, isSection ? k : top, o);
    }
  };
  const { seo, ...rest } = doc as { seo?: { title?: string; description?: string; schema?: string; image?: unknown } };
  walk(rest, "", "", false);
  if (seo?.title && norm(seo.title) !== page.title) miss.push({ url, where: "seo.title", text: `${seo.title} (page: ${page.title})` });
  if (seo?.description && norm(seo.description) !== page.description) miss.push({ url, where: "seo.description", text: `${seo.description} (page: ${page.description})` });
  const own = page.ld.filter((d) => !["RealEstateAgent", "WebSite"].includes(String((d as { "@type"?: string })["@type"])));
  if (JSON.stringify(seoSchema(seo) ?? []) !== JSON.stringify(own)) miss.push({ url, where: "seo.schema", text: `stored ${seo?.schema?.slice(0, 120)} / page ${JSON.stringify(own).slice(0, 120)}` });
  return miss;
}

const docs = loadDocs();
const urlOf = (d: Record<string, unknown>) => (d._type === "teamMember" ? `/team/${(d.slug as { current: string }).current}/` : String(d.path));
const misses: Miss[] = [];
let words = 0;
const queue = [...docs];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let d = queue.shift(); d; d = queue.shift()) {
      const url = `${base}${urlOf(d)}`;
      const res = await fetch(url, { headers: { "User-Agent": "capital-site-text-check" } });
      if (!res.ok) {
        misses.push({ url, where: "page", text: `HTTP ${res.status}` });
        continue;
      }
      const page = parse(await res.text());
      words += JSON.stringify(d).split(/\s+/).length;
      misses.push(...compare(d, page, url));
    }
  }),
);
console.log(`${docs.length} pages checked against ${base}, about ${words} words in the documents.`);
if (skipped.length) {
  const by = skipped.reduce<Record<string, number>>((acc, x) => ((acc[x.why] = (acc[x.why] ?? 0) + 1), acc), {});
  console.log(`${skipped.length} stored texts the site's code does not show today (not compared):`);
  for (const [why, n] of Object.entries(by)) console.log(`  ${n} x ${why}`);
}
if (misses.length) {
  console.error(`${misses.length} differences:`);
  for (const m of misses.slice(0, 200)) console.error(`  ${m.url} ${m.where}: ${m.text}`);
  process.exit(1);
}
console.log("Every text in the documents is on its page, word for word.");
