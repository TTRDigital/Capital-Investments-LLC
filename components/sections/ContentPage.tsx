import Link from "next/link";
import type { CtaSection, Page, SiteSettings } from "@/lib/types";
import { DESIGN_ATTR, accentLast, contentPageParts, type Block } from "@/lib/content-page";
import { Inline, Rich } from "@/components/ui/Rich";
import { ArrowUpRight, CheckCircle, MinusSquare, PlusSquare } from "@/components/ui/Icons";
import { Title } from "@/components/sections/parts";
import { Cta, Hero } from "@/components/sections/Basic";
import { Stats } from "@/components/sections/Home";

/*
 * Template for pages TTR OS writes as plain text (TTR-3312), in the site's own look at a calm reading width:
 * the photo hero under the home hero's dark shade, the home page's trust points, then the text as light cream
 * section cards with serif headings and the copper accent on the last word (as in "Our *Services*"). Bullet lists
 * use the home comparison card's green tick style. One dark "Track Record" band with the team photo (the home
 * page's own), the FAQ as an accordion, the services as text cards and one "Request a consultation" box.
 * No photos in the body unless the page's own text has them, and no new words: every word and component is the
 * site's own. Nothing fades in on scroll (data-no-reveal, app/globals.css), so all of it is visible at once.
 */

const COLUMN = "mx-auto w-full max-w-[780px] px-[16px]";
const bodyClass = "space-y-[16px] font-sans text-[16px] leading-[1.75] text-black/80 md:text-[17px]";
const subheadClass = "!mt-[28px] font-serif text-[20px] font-bold leading-[1.35] text-black md:text-[22px]";
const isPlain = (p: string) => !!p.trim() && !/^(## |- |\d+\.\s)/.test(p.trim());

function Heading({ text, as = "h2", size = "intro" }: { text: string; as?: "h2" | "h3"; size?: "intro" | "panel" }) {
  return <Title text={accentLast(text)} as={as} size={size} align="left" className="!text-left" />;
}

/** Bullet lists in the home comparison card's style (green ticks on a soft green card); everything else as text. */
function Body({ paras, className = "" }: { paras: string[]; className?: string }) {
  const runs: { list: boolean; paras: string[] }[] = [];
  for (const p of paras) {
    const list = p.trim().startsWith("- ");
    const last = runs[runs.length - 1];
    if (last && last.list === list) last.paras.push(p);
    else runs.push({ list, paras: [p] });
  }
  if (!runs.length) return null;
  return (
    <div className={`${bodyClass} ${className}`}>
      {runs.map((r, i) =>
        r.list ? (
          <ul key={i} className="space-y-[12px] rounded-[20px] bg-[rgb(99_186_103/0.1)] px-[18px] py-[20px] md:px-[26px] md:py-[24px]">
            {r.paras.map((p, j) => (
              <li key={j} className="flex items-start gap-[12px] text-black">
                <CheckCircle className="mt-[5px] h-[18px] w-[18px] shrink-0 text-tick" />
                <span>
                  <Inline text={p.trim().slice(2)} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Rich key={i} paras={r.paras} className="space-y-[16px]" headingClass={subheadClass} listClass="list-decimal space-y-[8px] pl-[22px] marker:text-copper" />
        ),
      )}
    </div>
  );
}

/** One text block as a light cream section card. The opening block shows its first plain paragraph as a white card. */
function SectionCard({ b, opening }: { b: Block; opening: boolean }) {
  const lead = opening ? b.body.findIndex(isPlain) : -1;
  const before = lead > 0 ? b.body.slice(0, lead) : [];
  const after = lead >= 0 ? b.body.slice(lead + 1) : b.body;
  return (
    <section className="rounded-[20px] bg-cream-2 px-[18px] py-[26px] md:px-[40px] md:py-[40px]">
      {b.heading ? <Heading text={b.heading} /> : null}
      <Body paras={before} className={b.heading ? "mt-[20px]" : ""} />
      {lead >= 0 ? (
        <Rich
          paras={[b.body[lead]]}
          className={`${b.heading || before.length ? "mt-[20px]" : ""} rounded-[14px] border-l-[4px] border-copper bg-white px-[18px] py-[16px] font-sans text-[17px] leading-[1.7] text-black shadow-[0_0_30px_0_rgb(209_209_209/0.2)] md:px-[26px] md:py-[20px] md:text-[18px]`}
        />
      ) : null}
      <Body paras={after} className={b.heading || lead >= 0 ? "mt-[20px]" : ""} />
    </section>
  );
}

/** The blocks in order. A block that is only a heading introduces the cards after it, so it stands above them. */
function Blocks({ blocks, opening, offset }: { blocks: Block[]; opening: number; offset: number }) {
  return (
    <div className="space-y-[20px]">
      {blocks.map((b, i) =>
        b.body.length ? (
          <SectionCard key={i} b={b} opening={offset + i === opening} />
        ) : (
          <div key={i} className={i > 0 ? "pt-[20px]" : ""}>
            <Heading text={b.heading} size="panel" />
          </div>
        ),
      )}
    </div>
  );
}

export function ContentPage({ page, pages, settings, crumbs }: { page: Page; pages: Page[]; settings: SiteSettings; crumbs: { label: string; href?: string }[] }) {
  const p = contentPageParts(page, pages);
  // One contact box: the page's own call to action when it has one, otherwise the footer's consultation heading and text.
  const cta: CtaSection | null =
    p.ctas[0] ??
    (settings.consultationHeading ? { _type: "cta", heading: settings.consultationHeading, text: settings.consultationText ? [settings.consultationText] : [], button: { label: "Let's Chat", href: "#chat" } } : null);
  const faqs = p.faqs.flatMap((f) => f.items);
  const faqHeading = p.faqs[0]?.heading;
  const opening = p.blocks.findIndex((b) => b.body.some(isPlain));
  // The dark Track Record band sits halfway through longer texts, after the text otherwise.
  const split = p.blocks.length >= 4 ? Math.ceil(p.blocks.length / 2) : p.blocks.length;
  const first = p.blocks.slice(0, split);
  const second = p.blocks.slice(split);

  return (
    <div data-no-reveal {...DESIGN_ATTR}>
      <Hero s={p.hero} crumbs={crumbs} homeShade />

      {p.trust.length ? (
        <section className="border-b border-black/10 py-[18px]">
          <ul className="container-box flex flex-col gap-y-[8px] font-sans text-[14px] leading-[1.45] text-black/80 md:flex-row md:flex-wrap md:justify-center md:gap-x-[28px] md:gap-y-[10px]">
            {p.trust.map((t, i) => (
              <li key={i} className="flex items-start gap-[8px]">
                <CheckCircle className="mt-[2px] h-[16px] w-[16px] shrink-0 text-copper" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className={`${COLUMN} pb-[30px] pt-[40px] md:pt-[60px]`}>
        <Blocks blocks={first} opening={opening} offset={0} />
      </div>

      {p.stats ? (
        <div className="py-[20px]">
          <Stats s={p.stats} />
        </div>
      ) : null}

      <div className={`${COLUMN} pb-[40px] pt-[30px] md:pb-[60px]`}>
        {second.length ? <Blocks blocks={second} opening={opening} offset={split} /> : null}

        {faqs.length ? (
          <section className={second.length ? "mt-[50px]" : ""}>
            {faqHeading ? <Heading text={faqHeading} size="panel" /> : null}
            <div className="mt-[24px] space-y-[12px]">
              {faqs.map((f, i) => (
                <details key={i} open={i === 0 ? true : undefined} className="group rounded-[10px] bg-cream-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-[16px] px-[18px] py-[16px] font-sans text-[16px] font-semibold leading-[1.45] text-[#1f2124] md:px-[26px] md:py-[20px] md:text-[17px]">
                    <span>{f.question}</span>
                    <PlusSquare className="acc-plus h-[16px] w-[16px] shrink-0 text-[#d5b49e]" />
                    <MinusSquare className="acc-minus h-[16px] w-[16px] shrink-0 text-copper" />
                  </summary>
                  <Rich paras={f.answer} className={`px-[18px] pb-[20px] md:px-[26px] ${bodyClass}`} listClass="list-disc space-y-[8px] pl-[22px] marker:text-copper" />
                </details>
              ))}
            </div>
          </section>
        ) : null}

        {p.services.length ? (
          <section className={second.length || faqs.length ? "mt-[50px]" : ""}>
            {p.servicesHeading ? <Heading text={p.servicesHeading} size="panel" /> : null}
            <ul className="mt-[24px] grid gap-[12px] sm:grid-cols-2">
              {p.services.map((s, i) => (
                <li key={i}>
                  {s.href ? (
                    <Link href={s.href} className="flex h-full items-start justify-between gap-[12px] rounded-[10px] bg-cream-2 px-[18px] py-[16px] font-roboto text-[16px] font-semibold leading-[1.4] text-black transition-colors hover:text-copper">
                      <span>{s.title}</span>
                      <ArrowUpRight className="mt-[3px] h-[14px] w-[14px] shrink-0 text-copper" />
                    </Link>
                  ) : (
                    <span className="block h-full rounded-[10px] bg-cream-2 px-[18px] py-[16px] font-roboto text-[16px] font-semibold leading-[1.4] text-black">{s.title}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {cta ? <Cta s={cta} /> : null}
    </div>
  );
}
