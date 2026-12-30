/**
 * Photo swaps seed plan (TTR-6226; the same shape as Alpha's content/legacy/photo-swaps-plan.json): for each page built into the code, the site photos it
 * shows, in page order, so TTR OS can seed each page's first photoSwaps draft with them (TTR-6225). Read only; it writes content/photo-swaps-plan.json.
 *   node --experimental-strip-types --no-warnings scripts/photo-swaps-plan.ts
 */
import { writeFileSync } from "node:fs";
import { fallbackPages } from "../lib/data/pages.ts";
import { photosOn } from "../lib/photo-swaps.ts";

const plan: Record<string, { from: string; file: string }[]> = {};
for (const p of fallbackPages) {
  const photos = photosOn(p.sections);
  if (photos.length) plan[p.path] = photos.map((src) => ({ from: src, file: src }));
}
writeFileSync("content/photo-swaps-plan.json", JSON.stringify(plan, null, 1) + "\n");
console.log(`${Object.keys(plan).length} pages, ${Object.values(plan).reduce((n, l) => n + l.length, 0)} photos`);
