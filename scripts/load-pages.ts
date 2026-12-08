/**
 * The site's pages and team profiles as Sanity documents (lib/load-docs.ts), loaded add-missing through TTR OS
 * (TTR-3851). TTR OS holds Capital's Sanity connection, so no Sanity token is needed here, and it only creates
 * documents whose id doesn't exist yet: anything already in Sanity (an edit in /cms, a page fixer change) is kept.
 *
 *   npm run load:pages                       # write content-export/pages-load.json (no network)
 *   npm run load:pages -- --send=dry         # ask TTR OS what it would create (writes nothing)
 *   npm run load:pages -- --send=apply       # create the missing documents
 *
 * --send needs TTR_PORTAL_KEY (a TTR OS key for Kia or the build team) in the environment. It is sent only to
 * portal.ttrdigitalmarketing.com.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadDocs } from "../lib/load-docs.ts";

const PORTAL = "https://portal.ttrdigitalmarketing.com/api/v1/seo/sanity-docs";
const CLIENT = "capital-investment";
const root = new URL("..", import.meta.url).pathname;
const send = process.argv.find((a) => a.startsWith("--send="))?.split("=")[1];

const docs = loadDocs();
const counts = docs.reduce<Record<string, number>>((acc, d) => ((acc[d._type] = (acc[d._type] ?? 0) + 1), acc), {});
mkdirSync(join(root, "content-export"), { recursive: true });
writeFileSync(join(root, "content-export", "pages-load.json"), JSON.stringify(docs, null, 2) + "\n");
console.log(`content-export/pages-load.json: ${docs.length} documents`, counts, `${Math.round(JSON.stringify(docs).length / 1024)} KB`);

if (send) {
  if (send !== "dry" && send !== "apply") throw new Error("--send=dry or --send=apply");
  const key = process.env.TTR_PORTAL_KEY;
  if (!key) throw new Error("Set TTR_PORTAL_KEY to send.");
  const total = { create: 0, exists: 0, invalid: 0, created: 0 };
  // TTR OS takes up to 200 documents and 4 MB a call.
  for (let i = 0; i < docs.length; i += 100) {
    const chunk = docs.slice(i, i + 100);
    const res = await fetch(PORTAL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ client: CLIENT, apply: send === "apply", projectId: "850gl5j0", dataset: "production", documents: chunk }),
    });
    const out = (await res.json()) as { error?: string; create?: string[]; exists?: string[]; invalid?: { id: string; why: string }[]; created?: number; projectId?: string; dataset?: string };
    if (!res.ok || out.error) throw new Error(`TTR OS answered ${res.status}: ${out.error ?? "no detail"}`);
    total.create += out.create?.length ?? 0;
    total.exists += out.exists?.length ?? 0;
    total.invalid += out.invalid?.length ?? 0;
    total.created += out.created ?? 0;
    for (const bad of out.invalid ?? []) console.error(`invalid ${bad.id}: ${bad.why}`);
    console.log(`${out.projectId}/${out.dataset} ${send}: ${out.create?.length ?? 0} to create, ${out.exists?.length ?? 0} already there${send === "apply" ? `, ${out.created ?? 0} created` : ""}`);
  }
  console.log(send === "apply" ? "Applied:" : "Dry run, nothing written:", total);
  if (total.invalid) process.exit(1);
}
