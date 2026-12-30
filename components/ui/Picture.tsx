import Image from "next/image";
import type { Img } from "@/lib/types";
import { altFor } from "@/lib/seo-overrides";

/**
 * next/image with the static-export loader.
 * - `priority`: the page's LCP image (hero): loaded eagerly with fetchPriority="high".
 * - `eager`: above the fold but not the LCP (logo): loaded eagerly, no preload, normal priority.
 * - everything else is lazy-loaded.
 */
export function Picture({
  img,
  className = "",
  sizes = "100vw",
  priority = false,
  eager = false,
  fill = false,
  preload = false,
}: {
  img?: Img;
  className?: string;
  sizes?: string;
  priority?: boolean;
  eager?: boolean;
  fill?: boolean;
  /** Also preload it with a <link> in <head> (TTR OS content pages' banner photo). Off by default. */
  preload?: boolean;
}) {
  if (!img?.src) return null;
  const loading = priority || eager ? ("eager" as const) : ("lazy" as const);
  // A photo with no alt text of its own takes the one seo/overrides.json holds for it, if any (lib/seo-overrides.ts).
  // A swapped photo (lib/photo-swaps.ts) says which swap it is, so the editing bar's next replace lands on that entry and nowhere else (TTR-6226).
  const common = { src: img.src, alt: altFor(img.alt, [img.src]), sizes, className, quality: 82, ...(img.ttrField ? { "data-ttr-field": img.ttrField } : {}), ...(preload ? { preload: true } : { loading }), ...(priority || preload ? { fetchPriority: "high" as const } : {}) };
  if (fill || !img.width || !img.height) return <Image {...common} alt={common.alt} fill />;
  return <Image {...common} alt={common.alt} width={img.width} height={img.height} />;
}
