/*
 * Page additions (Sanity type "pageAddition", sanity/schemaTypes/pageAddition.ts; TTR-4331, the same type and field names as
 * the Alpha, Ideal, Beverly Hills and Diamond sites). TTR OS saves an approved change to one of the site's pages as an
 * addition keyed by the page's address (ttr-portal lib/connectors/sanity.ts pageAdditionDoc). The site applies it on top of
 * the page's own content, inside the page's own template:
 * - `h1`: the page's H1 text (the hero heading; the legal pages' heading; the home banner; a post's title; a profile's name);
 * - `firstSentence` {from, to}: in the opening words, the exact visible text `from` becomes `to`, also across **bold**,
 *   _italic_ and [link](/path/) marks. Not found: nothing changes, so a stale draft never garbles the page;
 * - `leadSentence`: a sentence put in front of the opening words, which stay;
 * - `sections[]` {heading, body, bullets, cards}: shown as the site's own article sections (components/sections/Basic.tsx
 *   Article), before the page's questions, else before its closing call to action, else at the end.
 * Nothing changes on the live site until an addition is published (lib/content.ts getPageAddition reads published documents;
 * a signed TTR OS preview reads the draft). An addition with nothing in it changes nothing.
 *
 * Text here is the site's paragraph format (lib/types.ts: one string per paragraph, "## " sub-headings, "- " bullets,
 * **bold**, _italic_, [label](/path/) links). Pure (no Next.js imports) so `node --test` loads it.
 */
import type { ArticleSection, Page, Rich, Section } from "./types.ts";

type PtSpan = { _type?: string; text?: string | null; marks?: string[] | null };
type PtBlock = { _type?: string; style?: string | null; listItem?: string | null; children?: PtSpan[] | null; markDefs?: { _key?: string; _type?: string; href?: string | null }[] | null };

export type AdditionSection = {
  _key?: string | null;
  heading?: string | null;
  /** Portable Text (as TTR OS writes it) or plain paragraph strings. */
  body?: unknown;
  bullets?: (string | null)[] | null;
  cards?: { _key?: string | null; title?: string | null; text?: string | null; href?: string | null }[] | null;
};

/** An addition to an existing page (Sanity type "pageAddition"). */
export type PageAdditionDoc = {
  _id?: string;
  path?: string | null;
  h1?: string | null;
  firstSentence?: { from?: string | null; to?: string | null } | null;
  leadSentence?: string | null;
  sections?: AdditionSection[] | null;
};

/** GROQ projection for a page addition. */
export const PAGE_ADDITION_FIELDS = `{ _id, path, h1, firstSentence{ from, to }, leadSentence, sections[]{ _key, heading, body, bullets, cards[]{ _key, title, text, href } } }`;
/** The addition for `$path`, newest first. Published only on the live site; in a preview the drafts perspective puts drafts first. */
export const PAGE_ADDITION_QUERY = `*[_type == "pageAddition" && path == $path] | order(_updatedAt desc)[0]${PAGE_ADDITION_FIELDS}`;

/** A page address as the additions store it: "/", or "/a/b/" with both slashes. */
export function additionPath(path: string): string {
  const p = `/${path.replace(/^\/+|\/+$/g, "")}/`;
  return p === "//" ? "/" : p;
}

/** Raw GROQ result, made safe: anything that is not an addition object is null. */
export function asAddition(raw: unknown): PageAdditionDoc | null {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as PageAdditionDoc) : null;
}

/** A link the site can show: a page on this site, or a full https address. */
const SITE_PATH = /^\/([a-z0-9-]+\/)*(#[a-z0-9-]+)?$/;
const okHref = (href: string) => SITE_PATH.test(href) || /^https:\/\/[^\s()]+$/.test(href);

/** Plain words for text typed by TTR OS: no markup characters the site reads as marks, one line. */
const plainWords = (s: string) => s.replace(/\*+/g, "").replace(/\s+/g, " ").trim();

/* ---------------- sections ---------------- */

/** One Portable Text block's text: strong as **bold**, a link as [words](/path/) (a link wins over bold). */
function ptText(b: PtBlock): string {
  const defs = new Map((b.markDefs ?? []).map((d) => [d?._key ?? "", d]));
  return (b.children ?? [])
    .map((c) => {
      const text = String(c?.text ?? "").replace(/\*+/g, "");
      if (!text.trim()) return text;
      const marks = c?.marks ?? [];
      const link = marks.map((m) => defs.get(m)).find((d) => d?._type === "link" && okHref(String(d.href ?? "").trim()));
      if (link) return `[${text.replace(/[[\]]/g, "")}](${String(link.href).trim()})`;
      return marks.includes("strong") && text.trim() ? `**${text}**` : text;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/** A section's body as paragraphs: plain strings are paragraphs; Portable Text paragraphs, headings ("## ") and lists ("- ", "1. "). */
function bodyParas(body: unknown): Rich {
  const out: Rich = [];
  let n = 0;
  for (const raw of Array.isArray(body) ? body : []) {
    if (typeof raw === "string") {
      if (raw.trim()) out.push(plainWords(raw));
      continue;
    }
    const b = raw as PtBlock;
    if (!b || typeof b !== "object" || (b._type && b._type !== "block")) continue;
    const text = ptText(b);
    if (!text) continue;
    if (b.listItem === "number") out.push(`${++n}. ${text}`);
    else {
      n = 0;
      if (b.listItem === "bullet") out.push(`- ${text}`);
      else if (b.style && /^h[1-6]$/.test(b.style)) out.push(`## ${plainWords(text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"))}`);
      else out.push(text);
    }
  }
  return out;
}

/** The addition's sections as the site's own article sections: the heading as its H2, the text, the bullets and cards as lists. */
export function additionArticles(list: AdditionSection[] | null | undefined): ArticleSection[] {
  const out: ArticleSection[] = [];
  (list ?? []).forEach((s, i) => {
    const heading = plainWords(String(s?.heading ?? ""));
    if (!heading) return;
    const body = bodyParas(s.body);
    for (const b of s.bullets ?? []) if (plainWords(String(b ?? ""))) body.push(`- ${plainWords(String(b))}`);
    for (const c of s.cards ?? []) {
      const title = plainWords(String(c?.title ?? "")).replace(/[[\]]/g, "");
      if (!title) continue;
      const href = String(c.href ?? "").trim();
      const text = plainWords(String(c.text ?? ""));
      const head = SITE_PATH.test(href) ? `[${title}](${href})` : `**${title}**`;
      body.push(`- ${text ? `${head}: ${text}` : head}`);
    }
    if (body.length) out.push({ _type: "article", _key: `ttr-add-${String(s._key ?? i).replace(/[^\w-]/g, "")}`, heading, body });
  });
  return out;
}

/** Does this addition change anything? */
export function hasAddition(doc: PageAdditionDoc | null | undefined): doc is PageAdditionDoc {
  return Boolean(
    doc &&
      (plainWords(doc.h1 ?? "") ||
        plainWords(doc.leadSentence ?? "") ||
        (doc.firstSentence?.from?.trim() && doc.firstSentence.to?.trim()) ||
        additionArticles(doc.sections).length),
  );
}

/* ---------------- text replacement across marks ---------------- */

type Span = { text: string; mark?: "bold" | "italic"; href?: string };

/** One paragraph as components/ui/Rich.tsx Inline reads it: [label](/link/), **bold** and _italic_, left to right. */
export function spans(p: string): Span[] {
  const out: Span[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|(?<![\w])_(.+?)_(?![\w])/g;
  let last = 0;
  for (const m of p.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: p.slice(last, at) });
    if (m[1] !== undefined) out.push({ text: m[1], href: m[2] });
    else if (m[3] !== undefined) out.push({ text: m[3], mark: "bold" });
    else out.push({ text: m[4], mark: "italic" });
    last = at + m[0].length;
  }
  if (last < p.length) out.push({ text: p.slice(last) });
  return out;
}

const joinSpans = (list: Span[]) =>
  list.map((s) => (s.href ? `[${s.text}](${s.href})` : s.mark === "bold" && s.text.trim() ? `**${s.text}**` : s.mark === "italic" && s.text.trim() ? `_${s.text}_` : s.text)).join("");

/**
 * Replaces the first `from` (visible words, whitespace runs count as one space) in one paragraph, also when it crosses bold,
 * italic or link marks. Inside one span the span keeps its mark; across spans the words before and after keep theirs and the
 * new words go between them as plain text. Returns null when `from` is not in the paragraph.
 */
export function replaceInPara(p: string, from: string, to: string): string | null {
  const want = from.replace(/\s+/g, " ").trim();
  if (!want) return null;
  const list = spans(p);
  const chars: { ch: string; span: number; off: number }[] = [];
  list.forEach((s, si) => {
    for (let o = 0; o < s.text.length; o++) {
      const ch = /\s/.test(s.text[o]) ? " " : s.text[o];
      if (ch === " " && chars[chars.length - 1]?.ch === " ") continue;
      chars.push({ ch, span: si, off: o });
    }
  });
  const at = chars.map((c) => c.ch).join("").indexOf(want);
  if (at < 0) return null;
  const a = chars[at];
  const b = chars[at + want.length - 1];
  const words = plainWords(to);
  if (a.span === b.span) {
    const s = list[a.span];
    const text = s.text.slice(0, a.off) + (s.href ? words.replace(/[[\]]/g, "") : words) + s.text.slice(b.off + 1);
    return joinSpans(list.map((x, i) => (i === a.span ? { ...x, text } : x)));
  }
  // A space at the cut edge of a marked span goes outside the mark, so the new words keep their spacing.
  const beforeText = list[a.span].text.slice(0, a.off);
  const afterText = list[b.span].text.slice(b.off + 1);
  const pad = (t: string, end: boolean) => (end ? /\s$/.test(t) : /^\s/.test(t)) ? " " : "";
  const parts: Span[] = [
    ...list.slice(0, a.span),
    { ...list[a.span], text: beforeText.trimEnd() },
    { text: `${pad(beforeText, true)}${words}${pad(afterText, false)}` },
    { ...list[b.span], text: afterText.trimStart() },
    ...list.slice(b.span + 1),
  ];
  return joinSpans(parts.filter((s) => s.text));
}

/* ---------------- opening words ---------------- */

/** A plain paragraph: not a "## " sub-heading or a list line. */
const isPara = (p: string) => p.trim() !== "" && !/^(##\s|[-*]\s|\d+\.\s)/.test(p.trim());
/** An italic byline ("_By Reza Sabaii_") or a plain "By <Name>" line: not the opening words. */
const isByline = (p: string) => /^_By\s[^_]*_$/.test(p.trim()) || /^By\s+[A-Z][\w.'-]*(\s+[A-Z][\w.'-]*){0,4}(,\s*[A-Z][A-Za-z.,\s]*)?$/.test(p.trim());
/** Where the opening words can be: a plain paragraph that is not a byline. */
const isOpening = (p: string) => isPara(p) && !isByline(p);

/**
 * Paragraph lists with the addition's first-sentence change and lead sentence, read in page order. The opening words are the
 * first plain paragraph; `from` is looked for from there on and the first match changes. Same lists back when nothing applies.
 */
export function applyOpeningTo(lists: Rich[], add: PageAdditionDoc): Rich[] {
  const out = lists.map((l) => l);
  const start = out.findIndex((l) => l.some(isOpening));
  if (start < 0) return lists;
  const from = add.firstSentence?.from?.trim();
  const to = add.firstSentence?.to?.trim();
  if (from && to) {
    let done = false;
    for (let li = start; li < out.length && !done; li++) {
      for (let pi = li === start ? out[li].findIndex(isOpening) : 0; pi < out[li].length; pi++) {
        if (!isPara(out[li][pi])) continue;
        const next = replaceInPara(out[li][pi], from, to);
        if (next === null) continue;
        out[li] = out[li].map((x, j) => (j === pi ? next : x));
        done = true;
        break;
      }
    }
  }
  const lead = plainWords(add.leadSentence ?? "");
  if (lead) {
    const pi = out[start].findIndex(isOpening);
    out[start] = out[start].map((x, j) => (j === pi ? `${lead} ${x}` : x));
  }
  return out;
}

/** A paragraph list with the opening changes and the added sections at the end, as "## " sub-headings with their text (posts, profiles). */
export function applyToRich(paras: Rich, add: PageAdditionDoc | null | undefined): Rich {
  if (!hasAddition(add)) return paras;
  const [opened] = applyOpeningTo([paras], add);
  const extra = additionArticles(add.sections).flatMap((a) => [`## ${a.heading}`, ...a.body]);
  return extra.length ? [...opened, ...extra] : opened;
}

/* ---------------- pages ---------------- */

/** The section types that hold the page's H1 (components/sections/Basic.tsx Hero, Company.tsx Legal, HomeHero.tsx). */
const H1_TYPES = new Set<Section["_type"]>(["hero", "legal", "homeHero"]);

/** Where added sections join a page: before its questions, else before its closing call to action, else at the end. */
export function insertIndex(sections: Section[]): number {
  const faq = sections.findIndex((s) => s._type === "faq");
  if (faq >= 0) return faq;
  const cta = sections.map((s) => s._type).lastIndexOf("cta");
  return cta > 0 ? cta : sections.length;
}

/** The text fields a section shows as paragraphs, read for the opening words. */
const TEXT_FIELDS = ["text", "body"] as const;

/** A page with the addition applied: the H1 replaced, the opening words changed, the added sections shown as article sections. */
export function applyToPage(page: Page, add: PageAdditionDoc | null | undefined): Page {
  if (!hasAddition(add)) return page;
  let sections = page.sections.map((s) => ({ ...s })) as Section[];
  const h1At = sections.findIndex((s) => H1_TYPES.has(s._type));
  const h1 = plainWords(add.h1 ?? "");
  if (h1 && h1At >= 0) {
    const s = sections[h1At];
    sections[h1At] = (s._type === "homeHero" ? { ...s, h1 } : { ...s, heading: h1 }) as Section;
  }
  // Opening words: the paragraph fields of the sections after the H1 (the legal pages' text sits in the H1 section itself).
  const from = h1At >= 0 && sections[h1At]._type !== "legal" ? h1At + 1 : Math.max(h1At, 0);
  const slots: { i: number; field: (typeof TEXT_FIELDS)[number] }[] = [];
  for (let i = from; i < sections.length; i++) {
    const rec = sections[i] as unknown as Record<string, unknown>;
    for (const field of TEXT_FIELDS) if (Array.isArray(rec[field]) && (rec[field] as unknown[]).every((x) => typeof x === "string")) slots.push({ i, field });
  }
  const lists = slots.map(({ i, field }) => (sections[i] as unknown as Record<string, Rich>)[field]);
  const changed = applyOpeningTo(lists, add);
  slots.forEach(({ i, field }, k) => {
    if (changed[k] !== lists[k]) sections[i] = { ...sections[i], [field]: changed[k] } as Section;
  });
  const extra = additionArticles(add.sections);
  if (extra.length) {
    const at = insertIndex(sections);
    sections = [...sections.slice(0, at), ...extra, ...sections.slice(at)];
  }
  return { ...page, sections };
}
