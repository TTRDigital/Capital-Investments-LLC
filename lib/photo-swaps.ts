/**
 * Photo and word swaps (TTR-6226; the same reader as Alpha's TTR-6111): the client replaces a photo, or changes body words, on a page whose content is built
 * into the code (home, the service pages, every built-in page) from the editing bar in TTR OS. A photoSwaps document per page (sanity/schemaTypes) keeps:
 *   swaps:     { from: the built-in photo's address, image: the photo shown instead }
 *   textSwaps: { from: a run of body words exactly as the built-in copy has it, text: the words shown instead }
 * Only what the page shows changes: the words in headings, titles, buttons, links, questions and answers, and every SEO field and JSON-LD block, still
 * come from the built-in copy. A swap whose photo or words aren't on the page any more changes nothing. Each swapped photo carries its place in the
 * document (data-ttr-field) so the editing bar's next replace lands on that entry and nowhere else. TTR OS seeds each page's first draft with the photos
 * it shows today (content/photo-swaps-plan.json, scripts/photo-swaps-plan.ts); Kia approves before anything is published.
 * Pure (no fetch, no server-only) so the tests run the exact code the pages use.
 */
import { fromCms } from "./cms.ts";
import type { Img, Section } from "./types.ts";

export type PhotoSwap = { key: string; from: string; image: Img };
export type TextSwap = { key: string; from: string; text: string };
export type Swaps = { photos: PhotoSwap[]; words: TextSwap[] };
export const NO_SWAPS: Swaps = { photos: [], words: [] };

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
export const TEXT_MAX = 4000;
/** A run is swappable when it has at least this many words: shorter ones ("and", "Call") are too easily the same words somewhere else. */
const MIN_WORDS = 3;
export const swappableText = (t: unknown): t is string =>
  typeof t === "string" && t.length <= TEXT_MAX && !/@/.test(t) && t.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length >= MIN_WORDS;
const cleanText = (t: unknown): string | null => {
  if (typeof t !== "string") return null;
  const s = t.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return s && s.length <= TEXT_MAX ? s : null;
};

/** Pure: the photoSwaps document as the page reads it (from Sanity's raw document; anything unusable is left out). */
export function swapsFromCms(raw: unknown): Swaps {
  if (!isObj(raw)) return NO_SWAPS;
  const photos: PhotoSwap[] = [], words: TextSwap[] = [];
  for (const s of Array.isArray(raw.swaps) ? raw.swaps : []) {
    if (!isObj(s) || typeof s.from !== "string" || !s.from || typeof s._key !== "string") continue;
    const image = fromCms(s.image) as Img | null;
    if (image?.src) photos.push({ key: s._key, from: s.from, image });
  }
  for (const s of Array.isArray(raw.textSwaps) ? raw.textSwaps : []) {
    if (!isObj(s) || typeof s._key !== "string" || !swappableText(s.from)) continue;
    const text = cleanText(s.text);
    if (text) words.push({ key: s._key, from: s.from, text });
  }
  return { photos, words };
}

const isImg = (v: unknown): v is Img => isObj(v) && typeof v.src === "string" && typeof v.width === "number" && typeof v.height === "number";

/** Pure: every photo on the page whose address a swap names shows the swap's photo instead (its own size; the built-in alt text unless the swap has its own). */
export function applyPhotoSwaps(sections: Section[], photos: PhotoSwap[]): Section[] {
  if (!photos.length) return sections;
  const by = new Map(photos.map((p) => [p.from, p]));
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!isObj(v)) return v;
    if (isImg(v)) {
      const s = by.get(v.src);
      return s ? { ...v, src: s.image.src, width: s.image.width, height: s.image.height, alt: s.image.alt || v.alt, ttrField: `swaps[_key=="${s.key}"].image` } : v;
    }
    const out: Loose = {};
    for (const [k, x] of Object.entries(v)) out[k] = walk(x);
    return out;
  };
  return walk(sections) as Section[];
}

/** Keys whose words are never swapped: headings, titles, labels, buttons and links, and a question and its answer (they feed the FAQ structured data). */
const KEEP = new Set(["heading", "subheading", "title", "label", "href", "question", "answer", "button", "buttons", "link", "links", "seo", "name", "role"]);
/** Keys that hold body words: one paragraph per string ("## " lines are sub-headings and stay). */
const BODY = new Set(["text", "body"]);

/** Pure: body words that match a swap's run exactly show the swap's words. FAQ sections are never touched. */
export function applyTextSwaps(sections: Section[], words: TextSwap[]): Section[] {
  if (!words.length) return sections;
  const swap = (p: string) => {
    if (p.startsWith("## ")) return p;
    let out = p;
    for (const w of words) if (out.includes(w.from)) out = out.split(w.from).join(w.text);
    return out;
  };
  const walk = (v: unknown, key: string | null): unknown => {
    if (key && KEEP.has(key)) return v;
    if (Array.isArray(v)) return key && BODY.has(key) && v.every((x) => typeof x === "string") ? (v as string[]).map(swap) : v.map((x) => walk(x, null));
    if (!isObj(v)) return v;
    if (v._type === "faq") return v;
    const out: Loose = {};
    for (const [k, x] of Object.entries(v)) out[k] = walk(x, k);
    return out;
  };
  return walk(sections, null) as Section[];
}

/** Pure: both, in one go (photos first). */
export const applySwaps = (sections: Section[], s: Swaps): Section[] => applyTextSwaps(applyPhotoSwaps(sections, s.photos), s.words);

/** Pure: the photos a built-in page shows, for TTR OS's seed (content/photo-swaps-plan.json): each distinct site file, in page order. */
export function photosOn(sections: Section[]): string[] {
  const seen = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!isObj(v)) return;
    if (isImg(v)) { if (v.src.startsWith("/images/")) seen.add(v.src); return; }
    for (const x of Object.values(v)) walk(x);
  };
  walk(sections);
  return [...seen];
}
