/**
 * Checks every document the loader builds (lib/load-docs.ts) against the Studio schema (sanity/schemaTypes):
 * no field the schema doesn't have, every list item of a type the list allows, values of the right kind.
 * So nothing loaded shows as "unknown field" or "invalid" in /cms.
 *
 *   npx jiti scripts/check-load-schema.ts
 */
import { schemaTypes } from "../sanity/schemaTypes/index.ts";
import { loadDocs } from "../lib/load-docs.ts";

type Def = { name?: string; type: string; fields?: Def[]; of?: Def[] };
const byName = new Map<string, Def>((schemaTypes as unknown as Def[]).map((t) => [t.name!, t]));
const errors: string[] = [];
const PRIMITIVE: Record<string, string> = { string: "string", text: "string", url: "string", date: "string", datetime: "string", number: "number", boolean: "boolean" };
const IMAGE_KEYS = new Set(["asset", "hotspot", "crop"]);

function fieldsOf(def: Def): Def[] | null {
  if (def.fields) return def.fields;
  const named = byName.get(def.type);
  return named ? fieldsOf(named) : null;
}
const baseType = (def: Def): string => (byName.has(def.type) ? baseType(byName.get(def.type)!) : def.type);

function check(v: unknown, def: Def, at: string) {
  const base = baseType(def);
  if (PRIMITIVE[base]) {
    if (typeof v !== PRIMITIVE[base]) errors.push(`${at}: ${JSON.stringify(v)?.slice(0, 40)} is not a ${base}`);
    return;
  }
  if (base === "slug") {
    if (!v || typeof (v as { current?: unknown }).current !== "string") errors.push(`${at}: not a slug`);
    return;
  }
  if (base === "array") {
    if (!Array.isArray(v)) return void errors.push(`${at}: not a list`);
    const of = def.of ?? fieldsOfArray(def);
    v.forEach((item, i) => {
      const here = `${at}[${i}]`;
      if (item && typeof item === "object") {
        const t = (item as { _type?: string })._type;
        const member = of.find((m) => (m.name ?? m.type) === t) ?? (of.length === 1 && !t ? of[0] : undefined);
        if (!member) return void errors.push(`${here}: _type ${t} is not allowed here (${of.map((m) => m.name ?? m.type).join(", ")})`);
        check(item, member, here);
      } else {
        const member = of.find((m) => PRIMITIVE[baseType(m)] === typeof item);
        if (!member) errors.push(`${here}: a ${typeof item} is not allowed here`);
      }
    });
    return;
  }
  const fields = fieldsOf(def);
  if (!fields) return void errors.push(`${at}: no schema for type ${def.type}`);
  if (!v || typeof v !== "object" || Array.isArray(v)) return void errors.push(`${at}: not an object`);
  for (const [k, x] of Object.entries(v)) {
    if (k === "_type" || k === "_key" || k === "_id") continue;
    if (base === "image" && IMAGE_KEYS.has(k)) continue;
    const f = fields.find((ff) => ff.name === k);
    if (!f) errors.push(`${at}.${k}: no such field on ${def.name ?? def.type}`);
    else check(x, f, `${at}.${k}`);
  }
}
function fieldsOfArray(def: Def): Def[] {
  const named = byName.get(def.type);
  return named?.of ?? [];
}

const docs = loadDocs();
for (const d of docs) {
  const def = byName.get(d._type);
  if (!def) errors.push(`${d._id}: no document type ${d._type}`);
  else check(d, def, d._id);
}
if (errors.length) {
  console.error(`${errors.length} problems:\n${errors.slice(0, 60).join("\n")}`);
  process.exit(1);
}
console.log(`${docs.length} documents match the Studio schema.`);
