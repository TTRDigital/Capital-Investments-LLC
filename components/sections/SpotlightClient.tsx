"use client";

import { useState } from "react";
import { SPOTLIGHT_CATEGORIES, type SpotlightItem } from "@/lib/types";
import { Picture } from "@/components/ui/Picture";
import { ArrowRight } from "@/components/ui/Icons";

const TABS = ["All", ...SPOTLIGHT_CATEGORIES] as const;

/**
 * Filter buttons and the cards. Every card stays in the HTML (filtered ones are display: none), so search engines read them all.
 * A card's button shows only when it has a link; links leave the site in a new tab.
 */
export function SpotlightClient({ items }: { items: SpotlightItem[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const shown = (it: SpotlightItem) => tab === "All" || it.category === tab;
  const none = !items.some(shown);
  return (
    <div className="mt-12">
      <div role="group" aria-label="Filter by type" className="mx-auto flex max-w-[980px] flex-wrap justify-center gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`caps rounded-full border px-4 py-3 transition-colors sm:px-5 ${tab === t ? "border-ink bg-ink text-paper" : "border-line bg-white text-body hover:border-ink hover:text-ink"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-8">
        {items.map((it) => (
          <li key={it.title} className={`${shown(it) ? "flex" : "hidden"} flex-col overflow-hidden rounded-[24px] border border-line bg-white shadow-card`}>
            {it.image ? (
              <div className="relative aspect-[4/3] overflow-hidden">
                <Picture img={it.image} fill sizes="(min-width: 1024px) 380px, (min-width: 768px) 45vw, 100vw" className="object-cover" />
              </div>
            ) : null}
            <div className="flex flex-1 flex-col p-6 md:p-7">
              <p className="eyebrow">{it.label}</p>
              <h3 className="h-card mt-4 text-ink">{it.title}</h3>
              <p className="mt-3 text-[15px] leading-[1.7] text-body">{it.outlet}</p>
              {it.href ? (
                <div className="mt-auto pt-6">
                  <a href={it.href} target="_blank" rel="noopener" className="btn btn-outline">
                    {it.buttonLabel || "View"} <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {none ? <p className="mt-10 text-center text-body">Nothing in this category yet.</p> : null}
    </div>
  );
}
